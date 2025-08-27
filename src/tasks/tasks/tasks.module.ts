import { Module } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { ScheduleModule } from '@nestjs/schedule';
import { LdapModule } from 'src/auth/ldap/ldap.module';

@Module({
  providers: [TasksService],
  imports: [ScheduleModule.forRoot(), LdapModule],
  exports: [TasksService],
})
export class TasksModule {}
