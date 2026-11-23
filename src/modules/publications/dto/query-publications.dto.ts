import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import {
  PublicationStatus,
  PublicationTargetScope,
  PublicationType,
} from '../../../generated/prisma/enums.js';

export class QueryPublicationsDto {
  @ApiPropertyOptional({
    description: 'Free-text search (title, summary, content)',
  })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({
    description: 'Filter by publication type',
    enum: PublicationType,
  })
  @IsOptional()
  @IsEnum(PublicationType)
  type?: PublicationType;

  @ApiPropertyOptional({
    description: 'Filter by publication status',
    enum: PublicationStatus,
  })
  @IsOptional()
  @IsEnum(PublicationStatus)
  status?: PublicationStatus;

  @ApiPropertyOptional({
    description: 'Filter by visibility scope',
    enum: PublicationTargetScope,
  })
  @IsOptional()
  @IsEnum(PublicationTargetScope)
  scope?: PublicationTargetScope;

  @ApiPropertyOptional({
    description: 'Filter by consular post (UUID)',
  })
  @IsOptional()
  @IsUUID('4')
  diplomaticPostId?: string;

  @ApiPropertyOptional({
    description: 'Filter by issuing association (UUID)',
  })
  @IsOptional()
  @IsUUID('4')
  associationId?: string;

  @ApiPropertyOptional({
    description: 'Filter by keyword tag',
  })
  @IsOptional()
  @IsString()
  tag?: string;

  @ApiPropertyOptional({
    description: 'Filter featured publications only (Success Stories / major alerts)',
  })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isFeatured?: boolean;

  @ApiPropertyOptional({
    description: 'Page number',
    default: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({
    description: 'Number of items per page',
    default: 20,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;
}

