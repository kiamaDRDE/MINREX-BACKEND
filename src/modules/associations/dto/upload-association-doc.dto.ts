import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export const ALLOWED_ASSOCIATION_DOCUMENT_TYPES = [
  'STATUTES',
  'REGISTRATION_RECEIPT',
  'OFFICIAL_JOURNAL',
  'MEETING_MINUTES',
  'FOUNDING_MEMBERS_LIST',
  'OTHER',
  // Rétrocompatibilité alias FR
  'STATUTS',
  'RECEPISSE',
  'PV_ASSEMBLEE',
  'LISTE_BUREAU',
  'AUTRE',
] as const;

export class UploadAssociationDocumentDto {
  @ApiProperty({
    description:
      'Document type (STATUTES, REGISTRATION_RECEIPT, OFFICIAL_JOURNAL, MEETING_MINUTES, FOUNDING_MEMBERS_LIST, OTHER)',
    example: 'REGISTRATION_RECEIPT',
    enum: ALLOWED_ASSOCIATION_DOCUMENT_TYPES,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  @IsIn(ALLOWED_ASSOCIATION_DOCUMENT_TYPES)
  type!: string;

  @ApiProperty({
    description: 'Document label or title',
    example: 'Récépissé officiel de déclaration préfectorale',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  title!: string;
}
