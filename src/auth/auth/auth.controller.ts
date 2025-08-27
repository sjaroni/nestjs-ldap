import {
  Body,
  Controller,
  Post,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { LdapService } from '../ldap/ldap.service';
import { UserDto } from './dtos/user.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly ldapService: LdapService) {}

  @Post('login')
  async login(@Body() userDto: UserDto) {
    const isValid = await this.ldapService.authenticate(
      userDto.username,
      userDto.password,
    );
    if (!isValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // // Hier könnte ein JWT generiert werden oder Benutzerinfos zurückgegeben werden
    return { message: 'Login successful' };
  }

  @Post('userdata')
  async userdata(@Body() userDto: UserDto) {
    await this.ldapService.authenticate(userDto.username, userDto.password);
    const userInfo = await this.ldapService.getUserInfo(userDto.username);

    return {
      message: 'Login successful',
      cn: userInfo.cn,
      sn: userInfo.sn,
      givenName: userInfo.givenName,
      mail: userInfo.mail,
      groups: userInfo.memberOf,
    };
  }

  @Post('allMemberOfGroup')
  async allMemberOfGroup(@Body() body: { groupName: string }) {
    const { groupName } = body;
    return await this.ldapService.allMemberOfGroup(groupName);
  }

  @Post('isMemberOfGroup')
  async isMemberOfGroup(@Body() body: { username: string; groupName: string }) {
    const { username, groupName } = body;
    return await this.ldapService.isMemberOfGroup(username, groupName);
  }
}
