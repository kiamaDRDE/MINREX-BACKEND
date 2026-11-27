import {
  forwardRef,
  Global,
  type MiddlewareConsumer,
  Module,
  type NestModule,
} from '@nestjs/common';
import { AuthModule } from '../../modules/identity/auth/auth.module.js';
import { DynamicTranslationService } from './dynamic-translation.service.js';
import { I18nController } from './i18n.controller.js';
import { I18nMiddleware } from './i18n.middleware.js';
import { I18nService } from './i18n.service.js';

@Global()
@Module({
  imports: [forwardRef(() => AuthModule)],
  controllers: [I18nController],
  providers: [I18nService, DynamicTranslationService, I18nMiddleware],
  exports: [I18nService, DynamicTranslationService],
})
export class I18nModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(I18nMiddleware).forRoutes('*');
  }
}
