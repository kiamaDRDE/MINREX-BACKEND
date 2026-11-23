import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export enum AssociationReviewAction {
  APPROVE = 'APPROVE',
  REQUEST_CORRECTION = 'REQUEST_CORRECTION',
  REJECT = 'REJECT',
  SUSPEND = 'SUSPEND',
}

export class ReviewAssociationDto {
  @ApiProperty({
    description: 'Administrative review action to execute',
    enum: AssociationReviewAction,
  })
  @IsEnum(AssociationReviewAction)
  action!: AssociationReviewAction;

  @ApiPropertyOptional({
    description:
      'Mandatory administrative motive when requesting correction, rejecting, or suspending',
    example:
      'Please attach the official registration receipt issued by the competent local authority.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  motive?: string;
}

export class RequestCorrectionDto {
  @ApiProperty({
    description: 'Observations and list of items to be corrected by the association',
    example:
      'The uploaded bylaws are unsigned. Please upload the final version signed by the board.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  motive!: string;
}

export class RejectAssociationDto {
  @ApiProperty({
    description: 'Legal or administrative reason for rejection',
    example:
      'Statutory purpose does not meet diaspora association eligibility criteria.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  motive!: string;
}

export class SuspendAssociationDto {
  @ApiProperty({
    description: 'Reason for administrative suspension',
    example:
      'Reported cessation of activities or administrative notice currently under review.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  motive!: string;
}
