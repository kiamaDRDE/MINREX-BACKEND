import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import {
  AssociationCategory,
  AssociationStatus,
} from '../../../generated/prisma/enums.js';

export class QueryAssociationsDto {
  @ApiPropertyOptional({
    description: 'Free-text search (name, acronym, city, description)',
  })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({
    description: 'Filter by headquarters country (UUID)',
  })
  @IsOptional()
  @IsUUID('4')
  countryId?: string;

  @ApiPropertyOptional({
    description: 'Filter by association category',
    enum: AssociationCategory,
  })
  @IsOptional()
  @IsEnum(AssociationCategory)
  category?: AssociationCategory;

  @ApiPropertyOptional({
    description: 'Filter by competent diplomatic post (UUID)',
  })
  @IsOptional()
  @IsUUID('4')
  diplomaticPostId?: string;

  @ApiPropertyOptional({
    description: 'Filter by association status',
    enum: AssociationStatus,
  })
  @IsOptional()
  @IsEnum(AssociationStatus)
  status?: AssociationStatus;

  @ApiPropertyOptional({
    description: 'Current page number',
    default: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({
    description: 'Number of results per page',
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
