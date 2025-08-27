import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { LdapService } from 'src/auth/ldap/ldap.service';

@Injectable()
export class TasksService {
  constructor(private readonly ldapService: LdapService) {}

  @Cron(CronExpression.EVERY_10_HOURS)
  async handleGetAllUserInfos() {
    await this.ldapService.getAllUserInfos();
  }
}
