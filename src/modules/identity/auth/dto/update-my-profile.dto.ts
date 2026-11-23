import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import {
  IsSupportedLocale,
  TransformLocale,
} from '../../../../infrastructure/i18n/is-supported-locale.decorator.js';
import { getEnabledLocaleCodes } from '../../../../infrastructure/i18n/supported-locales.js';

export class UpdateMyProfileDto {
  @ApiPropertyOptional({
    description: 'User first name.',
    example: 'Ermon',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  firstName?: string;

  @ApiPropertyOptional({
    description: 'User last name.',
    example: 'Gabriel',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  lastName?: string;

  @ApiPropertyOptional({
    description: 'Optional public display name.',
    example: 'Ermon Gabriel',
    nullable: true,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (value === null) return null;
    return typeof value === 'string' ? value.trim() : value;
  })
  @IsString()
  @MaxLength(200)
  displayName?: string | null;

  @ApiPropertyOptional({
    description: 'Contact phone number in international format.',
    example: '+33612345678',
    nullable: true,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (value === null) return null;
    return typeof value === 'string' ? value.trim() : value;
  })
  @IsString()
  @MaxLength(30)
  phone?: string | null;

  @ApiPropertyOptional({
    description: 'Country of residence.',
    example: 'France',
    nullable: true,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (value === null) return null;
    return typeof value === 'string' ? value.trim() : value;
  })
  @IsString()
  @MaxLength(150)
  residenceCountry?: string | null;

  @ApiPropertyOptional({
    description: 'Preferred interface language code (ISO 639-1, e.g. fr, en).',
    enum: getEnabledLocaleCodes(),
    example: 'fr',
  })
  @IsOptional()
  @TransformLocale()
  @IsSupportedLocale()
  preferredLanguage?: string;
}
