import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsEnum,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  PublicationTargetScope,
  PublicationType,
} from '../../../generated/prisma/enums.js';

export class CreatePublicationDto {
  @ApiProperty({
    description: 'Main title of the article, announcement, or press release',
    example: 'Biometric Consular Enrollment Mission in Hamburg',
    maxLength: 250,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(5)
  @MaxLength(250)
  title!: string;

  @ApiProperty({
    description: 'Short teaser or summary',
    example: 'The Consulate General will conduct an outreach consular mission on April 15-16, 2026.',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(10)
  summary!: string;

  @ApiProperty({
    description: 'Full body of the article or publication (Markdown or formatted text)',
    example: '### Registration details\nCameroonian nationals are invited to...',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(20)
  content!: string;

  @ApiProperty({
    description: 'Publication type',
    enum: PublicationType,
    example: PublicationType.CONSULAR_NOTICE,
  })
  @IsEnum(PublicationType)
  type!: PublicationType;

  @ApiPropertyOptional({
    description: 'Target dissemination scope',
    enum: PublicationTargetScope,
    default: PublicationTargetScope.GLOBAL_PUBLIC,
  })
  @IsOptional()
  @IsEnum(PublicationTargetScope)
  scope?: PublicationTargetScope;

  @ApiPropertyOptional({
    description: 'Issuing or targeted consular post ID (UUID)',
    example: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
  })
  @IsOptional()
  @IsUUID('4')
  diplomaticPostId?: string;

  @ApiPropertyOptional({
    description: 'Issuing partner association ID (UUID)',
    example: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
  })
  @IsOptional()
  @IsUUID('4')
  associationId?: string;

  @ApiPropertyOptional({
    description: 'Cover image URL',
    example: 'https://cdn.minrex.cm/images/articles/hamburg-mission.jpg',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  coverImageUrl?: string;

  @ApiPropertyOptional({
    description: 'Attachments or attached document metadata',
    example: [{ name: 'official_notice.pdf', url: 'https://cdn.minrex.cm/docs/notice.pdf' }],
  })
  @IsOptional()
  @IsArray()
  attachments?: any[];

  @ApiPropertyOptional({
    description: 'Thematic tags',
    example: ['Consulate', 'Passports', 'Germany', 'Diaspora'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({
    description: 'Expiration or automatic archival date (ISO 8601)',
    example: '2026-12-31T23:59:59.000Z',
  })
  @IsOptional()
  @IsISO8601()
  expiresAt?: string;
}

