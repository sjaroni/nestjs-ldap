import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth/auth.module';
import { ConfigModule } from '@nestjs/config';
//import { LdapModule } from './auth/ldap/ldap.module';
import { TasksModule } from './tasks/tasks/tasks.module';

@Module({
  imports: [
    AuthModule,
    ConfigModule.forRoot({
      isGlobal: true,
      // envFilePath: !ENV ? '.env' : `.env.${ENV}`,
      // load: [ApplicationConfig, databaseConfig],
      // validationSchema: envValidator
    }),
    TasksModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
