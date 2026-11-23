import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { AccessTokenGuard } from '../../identity/auth/guards/access-token.guard.js';
import { PERMISSIONS } from '../../identity/authorization/constants/permissions.constants.js';
import { RequirePermissions } from '../../identity/authorization/decorators/require-permissions.decorator.js';
import { PermissionsGuard } from '../../identity/authorization/guards/permissions.guard.js';
import { AuthorizationScope } from '../../identity/authorization/decorators/authorization-scope.decorator.js';
import { QueryPublicationsDto } from '../dto/query-publications.dto.js';
import { ReviewPublicationDto } from '../dto/review-publication.dto.js';
import { PublicationsService } from '../publications.service.js';

type AuthenticatedRequest = Request & {
  auth?: {
    userId?: string;
    sessionId?: string;
  };
};

@ApiTags('Publications - Agent & Moderation')
@ApiBearerAuth('access-token')
@Controller('publications/agent')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class PublicationsAgentController {
  constructor(private readonly publicationsService: PublicationsService) {}

  @Get('queue/level1')
  @RequirePermissions(PERMISSIONS.PUBLICATIONS.REVIEW_LEVEL1)
  @AuthorizationScope({
    allowAssignedPosts: true,
  })
  @ApiOperation({
    summary: 'Level 1 moderation queue (consular agents / territorial moderators)',
    description:
      'List of submitted publications awaiting first-level verification.',
  })
  @ApiOkResponse({ description: 'Paginated Level 1 queue.' })
  getLevel1Queue(
    @Req() request: AuthenticatedRequest,
    @Query() query: QueryPublicationsDto,
  ) {
    return this.publicationsService.getLevel1Queue(request.auth!.userId!, query);
  }

  @Get('queue/level2')
  @RequirePermissions(PERMISSIONS.PUBLICATIONS.APPROVE_LEVEL2)
  @AuthorizationScope({
    allowAssignedPosts: true,
  })
  @ApiOperation({
    summary: 'Level 2 final approval queue (Post Managers / MINREX Central Directorate)',
    description:
      'List of publications that passed Level 1 review and await final publishing clearance.',
  })
  @ApiOkResponse({ description: 'Paginated Level 2 queue.' })
  getLevel2Queue(
    @Req() request: AuthenticatedRequest,
    @Query() query: QueryPublicationsDto,
  ) {
    return this.publicationsService.getLevel2Queue(request.auth!.userId!, query);
  }

  @Post(':id/review/level1')
  @AuthorizationScope({
    resource: 'publication',
    resourceIdParam: 'id',
  })
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.PUBLICATIONS.REVIEW_LEVEL1)
  @ApiOperation({
    summary: 'Level 1 decision: advance to Level 2, request correction, or reject',
  })
  @ApiOkResponse({ description: 'Level 1 decision recorded.' })
  reviewLevel1(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: ReviewPublicationDto,
  ) {
    return this.publicationsService.reviewLevel1(id, request.auth!.userId!, dto);
  }

  @Post(':id/review/level2')
  @AuthorizationScope({
    resource: 'publication',
    resourceIdParam: 'id',
  })
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.PUBLICATIONS.APPROVE_LEVEL2)
  @ApiOperation({
    summary: 'Level 2 decision: final approval and sovereign publication',
  })
  @ApiOkResponse({ description: 'Level 2 decision recorded and publication released.' })
  reviewLevel2(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: ReviewPublicationDto,
  ) {
    return this.publicationsService.reviewLevel2(id, request.auth!.userId!, dto);
  }

  @Post(':id/feature')
  @AuthorizationScope({
    resource: 'publication',
    resourceIdParam: 'id',
  })
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.PUBLICATIONS.FEATURE)
  @ApiOperation({
    summary: 'Enable or disable featured spotlight status (Success Story / major alert)',
  })
  @ApiOkResponse({ description: 'Featured status updated.' })
  setFeatured(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @Query('featured') featured: boolean = true,
  ) {
    return this.publicationsService.setFeatured(
      id,
      request.auth!.userId!,
      String(featured) === 'true',
    );
  }

  @Post(':id/archive')
  @AuthorizationScope({
    resource: 'publication',
    resourceIdParam: 'id',
  })
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.PUBLICATIONS.ARCHIVE)
  @ApiOperation({
    summary: 'Archive an expired or withdrawn publication',
  })
  @ApiOkResponse({ description: 'Publication archived.' })
  archivePublication(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.publicationsService.archivePublication(
      id,
      request.auth!.userId!,
    );
  }
}

