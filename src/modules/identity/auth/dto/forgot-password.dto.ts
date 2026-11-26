import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, MaxLength } from 'class-validator';

export class ForgotPasswordDto {
  @ApiProperty({
    description: 'Email address associated with the MINREX account.',
    example: 'citoyen@example.com',
  })
  @IsEmail()
  @MaxLength(255)
  email!: string;
}
