import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  IsUrl,
  MaxLength,
  Min,
} from 'class-validator';

export class UploadAssociationDocumentDto {
  @ApiProperty({
    description: 'Document type (STATUTS, RECEPISSE, PV_ASSEMBLEE, LISTE_BUREAU, AUTRE)',
    example: 'RECEPISSE',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  type!: string;

  @ApiProperty({
    description: 'Document label or title',
    example: 'Official prefecture declaration receipt',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  title!: string;

  @ApiProperty({
    description: 'Secure file access URL',
    example: 'https://storage.minrex.cm/associations/docs/receipt.pdf',
  })
  @IsUrl()
  @IsNotEmpty()
  @MaxLength(500)
  fileUrl!: string;

  @ApiProperty({
    description: 'Internal storage object key (S3/MinIO key)',
    example: 'associations/assoc-123/receipt.pdf',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  fileKey!: string;

  @ApiProperty({
    description: 'File size in bytes',
    example: 1048576,
  })
  @IsInt()
  @Min(1)
  fileSize!: number;

  @ApiProperty({
    description: 'Document MIME type (application/pdf, image/jpeg, etc.)',
    example: 'application/pdf',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  mimeType!: string;
}
