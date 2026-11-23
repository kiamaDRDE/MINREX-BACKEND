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
import { AssociationsService } from '../associations.service.js';
import { QueryAssociationsDto } from '../dto/query-associations.dto.js';
import {
  RejectAssociationDto,
  RequestCorrectionDto,
  SuspendAssociationDto,
} from '../dto/review-association.dto.js';

type AuthenticatedRequest = Request & {
  auth?: {
    userId?: string;
    sessionId?: string;
  };
};

@ApiTags('Associations - Agent Processing')
@ApiBearerAuth('access-token')
@Controller('associations/agent')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class AssociationsAgentController {
  constructor(private readonly associationsService: AssociationsService) {}

  @Get('queue')
  @RequirePermissions(PERMISSIONS.ASSOCIATIONS.READ)
  @AuthorizationScope({
    allowAssignedPosts: true,
  })
  @ApiOperation({
    summary: 'Consular review queue for associations',
    description:
      'Paginated list of association dossiers awaiting consular review or approval for posts assigned to the agent.',
  })
  @ApiOkResponse({ description: 'Consular review queue.' })
  getAgentQueue(
    @Req() request: AuthenticatedRequest,
    @Query() query: QueryAssociationsDto,
  ) {
    return this.associationsService.getAgentQueue(
      request.auth!.userId!,
      query,
    );
  }

  @Post(':id/start-review')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.ASSOCIATIONS.REVIEW)
  @AuthorizationScope({
    resource: 'association',
    resourceIdParam: 'id',
  })
  @ApiOperation({
    summary: 'Start consular review of an association dossier (UNDER_REVIEW)',
  })
  @ApiOkResponse({ description: 'Association dossier taken under review.' })
  startReview(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.associationsService.startReview(id, request.auth!.userId!);
  }

  @Post(':id/request-correction')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.ASSOCIATIONS.REQUEST_CORRECTION)
  @AuthorizationScope({
    resource: 'association',
    resourceIdParam: 'id',
  })
  @ApiOperation({
    summary: 'Request additional documents or motivated corrections (CORRECTION_REQUIRED)',
  })
  @ApiOkResponse({ description: 'Correction request sent to the declarant.' })
  requestCorrection(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: RequestCorrectionDto,
  ) {
    return this.associationsService.requestCorrection(id, request.auth!.userId!, dto);
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.ASSOCIATIONS.APPROVE)
  @AuthorizationScope({
    resource: 'association',
    resourceIdParam: 'id',
  })
  @ApiOperation({
    summary: 'Officially approve and certify an association (APPROVED)',
    description:
      'Grants digital consular certification and publishes the association in the official directory.',
  })
  @ApiOkResponse({ description: 'Association approved and certified.' })
  approveAssociation(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.associationsService.approveAssociation(id, request.auth!.userId!);
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.ASSOCIATIONS.REJECT)
  @AuthorizationScope({
    resource: 'association',
    resourceIdParam: 'id',
  })
  @ApiOperation({
    summary: 'Permanently reject an association registration request with legal motive (REJECTED)',
  })
  @ApiOkResponse({ description: 'Association rejected.' })
  rejectAssociation(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: RejectAssociationDto,
  ) {
    return this.associationsService.rejectAssociation(id, request.auth!.userId!, dto);
  }

  @Post(':id/suspend')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.ASSOCIATIONS.SUSPEND)
  @AuthorizationScope({
    resource: 'association',
    resourceIdParam: 'id',
  })
  @ApiOperation({
    summary: 'Administratively suspend a certified association (SUSPENDED)',
  })
  @ApiOkResponse({ description: 'Association administratively suspended.' })
  suspendAssociation(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: SuspendAssociationDto,
  ) {
    return this.associationsService.suspendAssociation(id, request.auth!.userId!, dto);
  }
}

