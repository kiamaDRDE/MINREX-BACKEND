import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { AccessTokenGuard } from '../identity/auth/guards/access-token.guard.js';
import { ChatbotOrchestratorService } from './chatbot-orchestrator.service.js';
import { ChatMessageDto } from './dto/chat-message.dto.js';
import { ChatResponseDto } from './dto/chat-response.dto.js';

type AuthenticatedRequest = Request & {
  auth?: {
    userId?: string;
    sessionId?: string;
  };
};

@ApiTags('Chatbot')
@ApiBearerAuth('access-token')
@Controller('chatbot')
@UseGuards(AccessTokenGuard)
export class ChatbotController {
  constructor(private readonly orchestrator: ChatbotOrchestratorService) {}

  @Post('member/message')
  @ApiOperation({
    summary: 'Ask a question to the MINREX virtual assistant',
    description:
      'Processes natural-language queries with RAG verification and read-only tools scoped to the authenticated citizen.',
  })
  @ApiOkResponse({
    description:
      'Structured administrative answer with official sources, direct action cards, and follow-up suggestions.',
    type: ChatResponseDto,
  })
  async sendMessage(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ChatMessageDto,
  ): Promise<ChatResponseDto> {
    const userId = req.auth?.userId;
    if (!userId) {
      throw new UnauthorizedException('Unauthenticated citizen identity.');
    }

    return this.orchestrator.handleUserMessage({
      userId,
      message: dto.message,
      conversationId: dto.conversationId,
      currentRoute: dto.currentRoute,
    });
  }

  @Get('member/suggestions')
  @ApiOperation({
    summary: 'Get contextual starter suggestions',
    description:
      'Returns relevant prompt suggestions based on the current screen visited by the diaspora member.',
  })
  @ApiOkResponse({ description: 'Contextual chatbot starter suggestions.' })
  async getSuggestions(
    @Req() req: AuthenticatedRequest,
    @Query('currentRoute') currentRoute?: string,
  ) {
    const userId = req.auth?.userId;
    if (!userId) {
      throw new UnauthorizedException('Unauthenticated citizen identity.');
    }

    return this.orchestrator.getSuggestions(userId, currentRoute);
  }
}

