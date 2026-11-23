import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ChatSourceDto {
  @ApiProperty({
    description: 'Official title of the reference document',
    example: 'Official Consular Registration Guide (2026 Edition)',
  })
  title!: string;

  @ApiProperty({
    description: 'Legal or administrative reference of the text',
    example: 'Decree No. 2013/112 setting chancery fees',
  })
  reference!: string;

  @ApiPropertyOptional({
    description: 'Last update or validation date of the source',
    example: '2026-01-15',
  })
  updatedAt?: string;
}

export type ActionCardType =
  | 'OPEN_INTERNAL_ROUTE'
  | 'OPEN_PROCEDURE'
  | 'VIEW_CENSUS'
  | 'VIEW_ASSISTANCE_CASE'
  | 'PREFILL_ASSISTANCE'
  | 'VIEW_DIPLOMATIC_POST'
  | 'VIEW_ASSOCIATION';

export class ActionCardDto {
  @ApiProperty({
    description: 'UI action type offered to the member',
    example: 'OPEN_INTERNAL_ROUTE',
    enum: [
      'OPEN_INTERNAL_ROUTE',
      'OPEN_PROCEDURE',
      'VIEW_CENSUS',
      'VIEW_ASSISTANCE_CASE',
      'PREFILL_ASSISTANCE',
      'VIEW_DIPLOMATIC_POST',
      'VIEW_ASSOCIATION',
    ],
  })
  type!: ActionCardType;

  @ApiProperty({
    description: 'Explicit title of the action card',
    example: 'Open my census dossier',
  })
  title!: string;

  @ApiProperty({
    description: 'Clear description of the procedure',
    example: 'Check the current status of your consular registration.',
  })
  description!: string;

  @ApiPropertyOptional({
    description: 'Validated internal redirect path (allowlisted)',
    example: '/espace/recensement',
  })
  actionUrl?: string;

  @ApiPropertyOptional({
    description: 'Typed data for controlled prefill (never auto-submitted)',
    example: { urgency: 'HIGH', categoryId: 'arrestation', city: 'Paris' },
  })
  prefillData?: Record<string, unknown>;
}

export class ChatResponseDto {
  @ApiProperty({
    description: 'Conversational session identifier',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  conversationId!: string;

  @ApiProperty({
    description: 'Markdown answer drafted in an official, supportive consular tone',
    example:
      'To obtain your consular card at the Embassy of Cameroon in Paris...',
  })
  reply!: string;

  @ApiPropertyOptional({
    description: 'Approved official sources supporting the answer',
    type: [ChatSourceDto],
  })
  sources?: ChatSourceDto[];

  @ApiPropertyOptional({
    description: 'Interactive guidance or prefill action cards',
    type: [ActionCardDto],
  })
  actionCards?: ActionCardDto[];

  @ApiProperty({
    description: 'Relevant follow-up question suggestions',
    example: [
      'Which supporting documents are required?',
      'What are the standard processing times?',
    ],
  })
  suggestedFollowUps!: string[];
}

