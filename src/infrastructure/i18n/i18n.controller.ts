import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AccessTokenGuard } from '../../modules/identity/auth/guards/access-token.guard.js';
import { DynamicTranslationService } from './dynamic-translation.service.js';
import { TranslateTextsDto } from './dto/translate-text.dto.js';
import { getRequestLocale } from './i18n-context.js';
import {
  DEFAULT_LOCALE,
  getEnabledLocales,
  normalizeLocale,
} from './supported-locales.js';

@ApiTags('Internationalization')
@Controller('i18n')
export class I18nController {
  constructor(
    private readonly dynamicTranslation: DynamicTranslationService,
  ) {}

  @Get('languages')
  @ApiOperation({
    summary: 'List enabled platform languages',
    description:
      'Returns the active languages configured in the MINREX platform registry and the default locale.',
  })
  @ApiOkResponse({
    description: 'Supported platform languages returned successfully.',
  })
  getLanguages() {
    return {
      defaultLocale: DEFAULT_LOCALE,
      locales: getEnabledLocales(),
      dynamicTranslation: this.dynamicTranslation.getStatus(),
    };
  }

  @Post('translate')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Translate dynamic texts on demand via sovereign LibreTranslate cache',
    description:
      'Translates up to 20 texts using the L1 Redis / L2 PostgreSQL sovereign translation cache. Gracefully returns original text if LibreTranslate is disabled or unavailable.',
  })
  @ApiOkResponse({
    description: 'Translated texts returned in the same order as input.',
  })
  async translateOnDemand(@Body() dto: TranslateTextsDto) {
    const targetLang = normalizeLocale(dto.targetLang) ?? getRequestLocale();
    const translations = await this.dynamicTranslation.translateBatch(
      dto.texts,
      {
        targetLang,
        sourceLang: dto.sourceLang ?? 'auto',
        scope: dto.scope ?? 'EPHEMERAL',
        force: true,
      },
    );

    return {
      targetLang,
      enabled: this.dynamicTranslation.isEnabled(),
      translations,
    };
  }
}
