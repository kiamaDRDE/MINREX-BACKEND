import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class ResetPasswordDto {
  @ApiProperty({
    description: '64-character hex password reset token received by email.',
    example:
      '4f947bc4a7a5c9356ebc7a8e8c152032cced74566916dc25c90ea0b1977d267c',
  })
  @IsString()
  @Length(64, 64)
  token!: string;

  @ApiProperty({
    description:
      'New password (min 8 chars, at least one uppercase letter, one lowercase letter, and one digit).',
    example: 'NewStrongPass456',
  })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  @Matches(/[A-Z]/, {
    message: 'Password must contain at least one uppercase letter',
  })
  @Matches(/[a-z]/, {
    message: 'Password must contain at least one lowercase letter',
  })
  @Matches(/[0-9]/, {
    message: 'Password must contain at least one number',
  })
  newPassword!: string;
}
