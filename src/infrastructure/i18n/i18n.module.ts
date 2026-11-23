import {
  Global,
  type MiddlewareConsumer,
  Module,
  type NestModule,
} from '@nestjs/common';
import { I18nController } from './i18n.controller.js';
import { I18nMiddleware } from './i18n.middleware.js';
import { I18nService } from './i18n.service.js';

@Global()
@Module({
  controllers: [I18nController],
  providers: [I18nService, I18nMiddleware],
  exports: [I18nService],
})
export class I18nModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(I18nMiddleware).forRoutes('*');
  }
}
