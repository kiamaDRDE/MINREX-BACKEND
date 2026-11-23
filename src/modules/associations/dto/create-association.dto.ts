import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsUrl,
  MaxLength,
} from 'class-validator';
import {
  AssociationCategory,
  AssociationMemberRole,
} from '../../../generated/prisma/enums.js';

export class CreateAssociationDto {
  @ApiProperty({
    description: 'Official name of the association',
    example: 'Cameroonian Diaspora Association of Ile-de-France (ACIF)',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @ApiPropertyOptional({
    description: 'Association acronym or short name',
    example: 'ACIF',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  acronym?: string;

  @ApiProperty({
    description: 'Thematic category of the association',
    enum: AssociationCategory,
    default: AssociationCategory.COMMUNITY,
  })
  @IsEnum(AssociationCategory)
  category: AssociationCategory = AssociationCategory.COMMUNITY;

  @ApiProperty({
    description: 'Detailed description and background of the association',
    example:
      'Community and mutual aid organization for Cameroonian nationals residing in Ile-de-France.',
  })
  @IsString()
  @IsNotEmpty()
  description!: string;

  @ApiPropertyOptional({
    description: 'Statutory missions, goals, and objectives',
  })
  @IsOptional()
  @IsString()
  objectives?: string;

  @ApiPropertyOptional({
    description: 'Official incorporation or local registration date',
    example: '2018-05-12',
  })
  @IsOptional()
  @IsDateString()
  creationDate?: string;

  @ApiProperty({
    description: 'Headquarters country ID (UUID)',
  })
  @IsUUID('4')
  countryId!: string;

  @ApiProperty({
    description: 'Headquarters city',
    example: 'Paris',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  city!: string;

  @ApiPropertyOptional({
    description: 'Full physical or postal address of the headquarters',
    example: '15 Rue de la Solidarite, 75019 Paris',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  address?: string;

  @ApiPropertyOptional({
    description: 'Postal code',
    example: '75019',
  })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  postalCode?: string;

  @ApiProperty({
    description: 'Official contact email address',
    example: 'contact@acif-france.org',
  })
  @IsEmail()
  email!: string;

  @ApiProperty({
    description: 'Official phone number',
    example: '+33 1 42 00 12 34',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  phone!: string;

  @ApiPropertyOptional({
    description: 'Official website or public page URL',
    example: 'https://acif-france.org',
  })
  @IsOptional()
  @IsUrl()
  websiteUrl?: string;

  @ApiPropertyOptional({
    description: 'Association logo URL',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  logoUrl?: string;

  @ApiPropertyOptional({
    description: 'Role of the declarant within the association',
    enum: AssociationMemberRole,
    default: AssociationMemberRole.PRESIDENT,
  })
  @IsOptional()
  @IsEnum(AssociationMemberRole)
  myRoleInAssociation?: AssociationMemberRole = AssociationMemberRole.PRESIDENT;

  @ApiPropertyOptional({
    description: 'Honorific title or exact board role',
    example: 'Founding President',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  myTitleInAssociation?: string = 'Président Fondateur';
}
