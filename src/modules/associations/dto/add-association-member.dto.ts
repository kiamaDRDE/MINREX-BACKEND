import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { AssociationMemberRole } from '../../../generated/prisma/enums.js';

export class AddAssociationMemberDto {
  @ApiProperty({
    description: 'Email address of the member to link',
    example: 'secretary@acif-france.org',
  })
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @ApiProperty({
    description: 'Role within the association',
    enum: AssociationMemberRole,
    example: AssociationMemberRole.SECRETARY_GENERAL,
  })
  @IsEnum(AssociationMemberRole)
  @IsNotEmpty()
  role!: AssociationMemberRole;

  @ApiPropertyOptional({
    description: 'Legal representative status (consular proxy)',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isLegalRepresentative?: boolean;

  @ApiPropertyOptional({
    description: 'Honorific title or board position',
    example: 'Deputy Secretary General',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  title?: string;
}

export class UpdateAssociationMemberDto {
  @ApiPropertyOptional({
    description: 'Role within the association',
    enum: AssociationMemberRole,
  })
  @IsOptional()
  @IsEnum(AssociationMemberRole)
  role?: AssociationMemberRole;

  @ApiPropertyOptional({
    description: 'Legal representative status (consular proxy)',
  })
  @IsOptional()
  @IsBoolean()
  isLegalRepresentative?: boolean;

  @ApiPropertyOptional({
    description: 'Title or board position',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  title?: string;

  @ApiPropertyOptional({
    description: 'Member active status',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
