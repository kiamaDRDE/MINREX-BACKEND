import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { ResponseInterceptor } from './common/interceptors/response.interceptor.js';

import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';
import { envValidationSchema } from './config/env.validation.js';
import { RedisModule } from './infrastructure/cache/redis.module.js';
import { DatabaseModule } from './infrastructure/database/database.module.js';
import { HealthModule } from './infrastructure/health/health.module.js';
import { I18nModule } from './infrastructure/i18n/i18n.module.js';
import { LoggingModule } from './infrastructure/logging/logging.module.js';
import { IdentityModule } from './modules/identity/identity.module.js';
import { MailModule } from './infrastructure/mail/mail.module.js';
import { NetworkModule } from './modules/network/network.module.js';
import { CensusModule } from './modules/census/census.module.js';
import { AssistanceModule } from './modules/assistance/assistance.module.js';
import { TalentModule } from './modules/talent/talent.module.js';
import { MentorshipModule } from './modules/mentorship/mentorship.module.js';
import { NotificationModule } from './modules/notifications/notification.module.js';
import { AssociationsModule } from './modules/associations/associations.module.js';
import { PublicationsModule } from './modules/publications/publications.module.js';
import { ChatbotModule } from './modules/chatbot/chatbot.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: envValidationSchema,
    }),

    LoggingModule,
    I18nModule,
    DatabaseModule,
    RedisModule,
    HealthModule,
    IdentityModule,
    MailModule,
    NetworkModule,
    CensusModule,
    AssistanceModule,
    TalentModule,
    MentorshipModule,
    NotificationModule,
    AssociationsModule,
    PublicationsModule,
    ChatbotModule,
  ],

  providers: [
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: ResponseInterceptor,
    },
  ],
})
export class AppModule {}
