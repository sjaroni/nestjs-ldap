import {
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as ldap from 'ldapjs';
import { ForbiddenException } from '@nestjs/common';

@Injectable()
export class LdapService implements OnModuleInit, OnModuleDestroy {
  private client: ldap.client;

  constructor(private configService: ConfigService) {}

  onModuleDestroy() {
    this.client?.unbind();
  }

  onModuleInit() {
    this.client = ldap.createClient({
      url: this.configService.get<string>('LDAP_URL'),
      tlsOptions: {
        rejectUnauthorized: false,
      },
      reconnect: {
        initialDelay: 100,
        maxDelay: 10000,
        failAfter: Infinity,
      },
    });

    this.client.on('error', (err) => {
      if (err.code === 'ECONNRESET') {
        console.warn(
          'Verbindung wurde zurückgesetzt. Reconnect wird versucht...',
        );
      }
    });
  }

  private async bindClient(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.client.bind(
        this.configService.get<string>('LDAP_BIND_DN'),
        this.configService.get<string>('LDAP_PASSWORD'),
        (err) => {
          if (err) {
            //console.error('LDAP Bind error:', err);
            reject(err);
          } else {
            //console.log('LDAP Bind erfolgreich');
            resolve();
          }
        },
      );
    });
  }

  public async authenticate(
    username: string,
    password: string,
  ): Promise<boolean> {
    const userDn = `CN=${username},OU=Users,OU=0310,OU=Tenants,DC=idfp,DC=rz,DC=bankenit,DC=de`;

    return new Promise((resolve, reject) => {
      this.client.bind(userDn, password, (err) => {
        if (err) {
          //console.log('LDAP bind failed:', err.message);
          return reject(new UnauthorizedException('Invalid credentials'));
        }

        // Erfolgreich authentifiziert
        resolve(true);
      });
    });
  }

  public async getUserInfo(username: string): Promise<any> {
    const baseDn = `OU=Users,OU=0310,OU=Tenants,DC=idfp,DC=rz,DC=bankenit,DC=de`;
    const searchOptions = {
      scope: 'sub',
      filter: `(&(objectClass=user)(sAMAccountName=${username}))`,
      attributes: ['cn', 'sn', 'givenName', 'mail', 'memberOf'],
    };

    return new Promise((resolve, reject) => {
      this.client.search(baseDn, searchOptions, (err, res) => {
        if (err) {
          return reject(err);
        }

        let user: any = null;

        res.on('searchEntry', (entry) => {
          const userObj: any = {};
          entry.attributes.forEach((attr) => {
            let value = attr.values.length === 1 ? attr.values[0] : attr.values;

            if (attr.type === 'memberOf') {
              if (Array.isArray(value)) {
                value = value.map((group: string) => {
                  const trimmed = group.substring(3);
                  return trimmed.split(',')[0];
                });
              } else {
                const trimmed = value.substring(3);
                value = [trimmed.split(',')[0]];
              }

              // Prüfe Gruppenmitgliedschaft
              const startAccessGroup = 'GM-BNK-0310-1VB_EDV';
              if (!value.includes(startAccessGroup)) {
                // NestJS-spezifische Exception
                return reject(
                  new ForbiddenException(
                    'Benutzer ist nicht Mitglied der Gruppe ' +
                      startAccessGroup,
                  ),
                );
              }
            }

            userObj[attr.type] = value;
          });

          user = userObj;
        });

        res.on('end', () => {
          if (user) {
            resolve(user);
          } else {
            reject(new Error('User not found'));
          }
        });
      });
    });
  }

  public async allMemberOfGroup(groupName: string): Promise<string[]> {
    const fullGroupDN = `CN=${groupName},OU=IndividualGroups,OU=0310,OU=Tenants,DC=idfp,DC=rz,DC=bankenit,DC=de`;

    await this.bindClient();

    return new Promise((resolve, reject) => {
      const opts = {
        scope: 'base',
        attributes: ['member'],
      };

      // Suche nach der Gruppe
      this.client.search(fullGroupDN, opts, (err, res) => {
        if (err) {
          return reject('Search error: ' + err);
        }

        let members: string[] = [];

        res.on('searchEntry', (entry) => {
          const memberAttr = entry.attributes.find(
            (attr) => attr.type === 'member',
          );
          if (memberAttr) {
            members = memberAttr.values;
          }
        });

        res.on('error', (err) => {
          reject('Search error: ' + err);
        });

        res.on('end', () => {
          resolve(members);
        });
      });
    });
  }

  public async isMemberOfGroup(
    username: string,
    groupName: string,
  ): Promise<boolean> {
    await this.bindClient();

    const baseDn =
      'OU=Users,OU=0310,OU=Tenants,DC=idfp,DC=rz,DC=bankenit,DC=de';
    const searchOptions = {
      scope: 'sub',
      filter: `(&(objectClass=user)(sAMAccountName=${username}))`,
      attributes: ['memberOf'],
    };

    const fullGroupDN = `CN=${groupName},OU=IndividualGroups,OU=0310,OU=Tenants,DC=idfp,DC=rz,DC=bankenit,DC=de`;

    return new Promise((resolve, reject) => {
      this.client.search(baseDn, searchOptions, (err, res) => {
        if (err) {
          console.error('LDAP Search error:', err);
          return reject(err);
        }

        let isMember = false;

        res.on('searchEntry', (entry) => {
          const memberOfAttr = entry.attributes.find(
            (attr) => attr.type === 'memberOf',
          );
          if (memberOfAttr) {
            const groups = memberOfAttr.values;
            isMember = groups.includes(fullGroupDN);
          }
        });

        res.on('error', (err) => {
          console.error('LDAP Search error:', err);
          reject(err);
        });

        res.on('end', () => {
          resolve(isMember);
        });
      });
    });
  }

  public async getAllUserInfos(): Promise<void> {
    await this.bindClient();

    const baseDn =
      'OU=Users,OU=0310,OU=Tenants,DC=idfp,DC=rz,DC=bankenit,DC=de';
    const searchOptions = {
      scope: 'sub',
      filter: '(objectClass=user)', // alle Benutzerobjekte
      attributes: ['cn', 'sn', 'givenName'],
    };

    this.client.search(baseDn, searchOptions, (err, res) => {
      if (err) {
        console.error('LDAP Search error:', err);
        return;
      }

      res.on('searchEntry', (entry) => {
        const userObj: any = {};

        entry.attributes.forEach((attr) => {
          let value = attr.values.length === 1 ? attr.values[0] : attr.values;

          if (attr.type === 'memberOf') {
            if (Array.isArray(value)) {
              value = value.map((group: string) => {
                const trimmed = group.substring(3);
                return trimmed.split(',')[0];
              });
            } else {
              const trimmed = value.substring(3);
              value = [trimmed.split(',')[0]];
            }
          }

          userObj[attr.type] = value;
        });

        console.log('Benutzer:', userObj);
      });

      res.on('error', (err) => {
        console.error('LDAP Search error:', err);
      });

      res.on('end', () => {
        console.log('Benutzer-Suche abgeschlossen.');
      });
    });
  }
}
