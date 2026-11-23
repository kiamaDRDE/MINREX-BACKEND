import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { AccessTokenGuard } from '../identity/auth/guards/access-token.guard.js';
import { PERMISSIONS } from '../identity/authorization/constants/permissions.constants.js';
import { RequirePermissions } from '../identity/authorization/decorators/require-permissions.decorator.js';
import { PermissionsGuard } from '../identity/authorization/guards/permissions.guard.js';
import { CreatePublicationDto } from './dto/create-publication.dto.js';
import { QueryPublicationsDto } from './dto/query-publications.dto.js';
import { UpdatePublicationDto } from './dto/update-publication.dto.js';
import { PublicationsService } from './publications.service.js';
import { AuthorizationScope } from '../identity/authorization/decorators/authorization-scope.decorator.js';
import { RequireAnyPermissions } from '../identity/authorization/decorators/require-any-permissions.decorator.js';

type AuthenticatedRequest = Request & {
  auth?: {
    userId?: string;
    sessionId?: string;
  };
};

@ApiTags('Publications')
@ApiBearerAuth('access-token')
@Controller('publications')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class PublicationsController {
  constructor(private readonly publicationsService: PublicationsService) {}

  /*
  |--------------------------------------------------------------------------
  | 1. Official & Community News Feed
  |--------------------------------------------------------------------------
  */

  @Get('feed')
  @RequireAnyPermissions(
    PERMISSIONS.PUBLICATIONS.READ_SELF,
    PERMISSIONS.PUBLICATIONS.READ,
  )
  @AuthorizationScope({
    allowAssignedPosts: true,
  })
  @ApiOperation({
    summary: 'Official and community news feed (published articles)',
    description:
      'Paginated search filterable by publication type, consular scope, thematic tag, or featured status.',
  })
  @ApiOkResponse({ description: 'Paginated published items.' })
  getFeed(@Query() query: QueryPublicationsDto) {
    return this.publicationsService.getPublicFeed(query);
  }

  @Get('me')
  @RequirePermissions(PERMISSIONS.PUBLICATIONS.READ_SELF)
  @ApiOperation({
    summary: 'List publications authored by the current user',
    description:
      'Displays all statuses (drafts, pending Level 1/Level 2 review, published, correction required).',
  })
  @ApiOkResponse({ description: 'List of author publications.' })
  getMyPublications(@Req() request: AuthenticatedRequest) {
    return this.publicationsService.getMyPublications(request.auth!.userId!);
  }

  /*
  |--------------------------------------------------------------------------
  | 2. Single Publication Lookup by Slug or UUID
  |--------------------------------------------------------------------------
  */

  @Get(':identifier')
  @RequireAnyPermissions(
    PERMISSIONS.PUBLICATIONS.READ_SELF,
    PERMISSIONS.PUBLICATIONS.READ,
  )
  @AuthorizationScope({
    resource: 'publication',
    resourceIdParam: 'identifier',
  })
  @ApiOperation({
    summary: 'Get publication details by slug or UUID',
  })
  @ApiOkResponse({ description: 'Publication details.' })
  getPublication(
    @Param('identifier') identifier: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.publicationsService.getPublicationBySlugOrId(
      identifier,
      request.auth?.userId,
    );
  }

  /*
  |--------------------------------------------------------------------------
  | 3. Authoring & Citizen / Association Lifecycle
  |--------------------------------------------------------------------------
  */

  @Post()
  @RequirePermissions(PERMISSIONS.PUBLICATIONS.CREATE)
  @ApiOperation({
    summary: 'Create a draft publication, article, or official notice',
  })
  @ApiCreatedResponse({ description: 'Publication draft created.' })
  createPublication(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreatePublicationDto,
  ) {
    return this.publicationsService.createPublication(request.auth!.userId!, dto);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.PUBLICATIONS.UPDATE_SELF)
  @ApiOperation({
    summary: 'Update a draft or address a correction request',
  })
  @ApiOkResponse({ description: 'Publication updated.' })
  updatePublication(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdatePublicationDto,
  ) {
    return this.publicationsService.updatePublication(id, request.auth!.userId!, dto);
  }

  @Post(':id/submit')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.PUBLICATIONS.SUBMIT)
  @ApiOperation({
    summary: 'Submit a publication for Level 1 review (PENDING_LEVEL1_REVIEW)',
  })
  @ApiOkResponse({ description: 'Publication submitted successfully.' })
  submitPublication(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.publicationsService.submitPublication(id, request.auth!.userId!);
  }

  @Delete(':id')
  @RequireAnyPermissions(
    PERMISSIONS.PUBLICATIONS.DELETE,
    PERMISSIONS.PUBLICATIONS.UPDATE_SELF,
  )
  @AuthorizationScope({
    resource: 'publication',
    resourceIdParam: 'id',
  })
  @ApiOperation({
    summary: 'Delete a publication (author draft or administrative deletion)',
  })
  @ApiOkResponse({ description: 'Publication deleted.' })
  deletePublication(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.publicationsService.deletePublication(id, request.auth!.userId!);
  }
}
