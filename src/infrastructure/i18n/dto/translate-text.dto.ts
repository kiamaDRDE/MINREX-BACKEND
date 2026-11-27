import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class TranslateTextsDto {
  @ApiProperty({
    description: 'Texts to translate on demand (max 20 items per request).',
    type: [String],
    example: ['Demande de renouvellement de passeport consulaire'],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(4000, { each: true })
  texts!: string[];

  @ApiPropertyOptional({
    description: 'Target locale code (defaults to request Accept-Language).',
    example: 'en',
  })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  targetLang?: string;

  @ApiPropertyOptional({
    description: 'Optional source language hint (or "auto").',
    example: 'fr',
  })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  sourceLang?: string;

  @ApiPropertyOptional({
    description:
      'Cache retention tier: SHARED (Redis + PostgreSQL) or EPHEMERAL (Redis only, for private casework).',
    enum: ['SHARED', 'EPHEMERAL'],
    default: 'EPHEMERAL',
  })
  @IsOptional()
  @IsIn(['SHARED', 'EPHEMERAL'])
  scope?: 'SHARED' | 'EPHEMERAL';
}
