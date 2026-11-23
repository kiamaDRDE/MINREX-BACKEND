import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { DEFAULT_LOCALE, getEnabledLocales } from './supported-locales.js';

@ApiTags('Internationalization')
@Controller('i18n')
export class I18nController {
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
    };
  }
}
