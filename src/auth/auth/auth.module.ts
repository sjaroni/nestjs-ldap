import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { LdapModule } from '../ldap/ldap.module';
import { LdapService } from '../ldap/ldap.service';

@Module({
  imports: [LdapModule],
  controllers: [AuthController],
  providers: [LdapService],
})
export class AuthModule {}
