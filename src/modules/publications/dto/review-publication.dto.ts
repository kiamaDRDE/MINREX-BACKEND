import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { PublicationReviewDecision } from '../../../generated/prisma/enums.js';

export class ReviewPublicationDto {
  @ApiProperty({
    description: 'Moderation or approval decision',
    enum: PublicationReviewDecision,
    example: PublicationReviewDecision.VALIDATED_TO_LEVEL2,
  })
  @IsEnum(PublicationReviewDecision)
  @IsNotEmpty()
  decision!: PublicationReviewDecision;

  @ApiPropertyOptional({
    description: 'Mandatory comment or motive when requesting correction or rejecting',
    example: 'Please clarify the list of required supporting documents in paragraph 2.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;
}

