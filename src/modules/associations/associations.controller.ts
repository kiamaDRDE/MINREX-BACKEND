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
import { AssociationsService } from './associations.service.js';
import {
  AddAssociationMemberDto,
  UpdateAssociationMemberDto,
} from './dto/add-association-member.dto.js';
import { CreateAssociationDto } from './dto/create-association.dto.js';
import { QueryAssociationsDto } from './dto/query-associations.dto.js';
import { UpdateAssociationDto } from './dto/update-association.dto.js';
import { UploadAssociationDocumentDto } from './dto/upload-association-doc.dto.js';
import { AuthorizationScope } from '../identity/authorization/decorators/authorization-scope.decorator.js';
import { RequireAnyPermissions } from '../identity/authorization/decorators/require-any-permissions.decorator.js';

type AuthenticatedRequest = Request & {
  auth?: {
    userId?: string;
    sessionId?: string;
  };
};

@ApiTags('Associations')
@ApiBearerAuth('access-token')
@Controller('associations')
@UseGuards(AccessTokenGuard, PermissionsGuard)
export class AssociationsController {
  constructor(private readonly associationsService: AssociationsService) {}

  /*
  |--------------------------------------------------------------------------
  | 1. Citizen Declaration & Directory (Diaspora Space)
  |--------------------------------------------------------------------------
  */

  @Post()
  @RequirePermissions(PERMISSIONS.ASSOCIATIONS.CREATE)
  @ApiOperation({
    summary: 'Create a new diaspora association draft',
    description:
      'Initializes the association file, assigns the creator as President/Legal Representative, and links it to the competent consular post.',
  })
  @ApiCreatedResponse({ description: 'Association draft created.' })
  createAssociation(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateAssociationDto,
  ) {
    return this.associationsService.createAssociation(request.auth!.userId!, dto);
  }

  @Get('me')
  @RequirePermissions(PERMISSIONS.ASSOCIATIONS.READ_SELF)
  @ApiOperation({
    summary: 'List associations created by or including the current user',
  })
  @ApiOkResponse({ description: 'List of user associations.' })
  getMyAssociations(@Req() request: AuthenticatedRequest) {
    return this.associationsService.getMyAssociations(request.auth!.userId!);
  }

  @Get('directory')
  @RequireAnyPermissions(
    PERMISSIONS.ASSOCIATIONS.READ_SELF,
    PERMISSIONS.ASSOCIATIONS.READ,
  )
  @ApiOperation({
    summary: 'Official directory of recognized Cameroonian associations (APPROVED)',
    description: 'Paginated search with filters by country, city, category, and diplomatic post.',
  })
  @ApiOkResponse({ description: 'Paginated official directory results.' })
  getDirectory(@Query() query: QueryAssociationsDto) {
    return this.associationsService.getDirectory(query);
  }

  /*
  |--------------------------------------------------------------------------
  | 2. Detailed Consultation & File Updates
  |--------------------------------------------------------------------------
  */

  @Get(':id')
  @RequireAnyPermissions(
    PERMISSIONS.ASSOCIATIONS.READ_SELF,
    PERMISSIONS.ASSOCIATIONS.READ,
  )
  @AuthorizationScope({
    resource: 'association',
    resourceIdParam: 'id',
  })
  @ApiOperation({
    summary: 'Get comprehensive details of an association',
    description:
      'Returns general information, board members, and for members/agents: attached documents and review history.',
  })
  @ApiOkResponse({ description: 'Association details.' })
  getAssociationById(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.associationsService.getAssociationById(id, request.auth?.userId);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.ASSOCIATIONS.UPDATE_SELF)
  @ApiOperation({
    summary: 'Update association details (Draft or Correction required)',
  })
  @ApiOkResponse({ description: 'Association record updated.' })
  updateAssociation(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateAssociationDto,
  ) {
    return this.associationsService.updateAssociation(id, request.auth!.userId!, dto);
  }

  @Post(':id/submit')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.ASSOCIATIONS.SUBMIT)
  @ApiOperation({
    summary: 'Officially submit the association dossier for consular review',
    description:
      'Verifies mandatory documents, transitions status to SUBMITTED, and notifies the competent diplomatic post.',
  })
  @ApiOkResponse({ description: 'Association submitted for review.' })
  submitAssociation(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.associationsService.submitAssociation(id, request.auth!.userId!);
  }

  @Post(':id/documents')
  @RequirePermissions(PERMISSIONS.ASSOCIATIONS.UPDATE_SELF)
  @ApiOperation({
    summary: 'Upload a supporting document for the association (bylaws, receipt, etc.)',
  })
  @ApiCreatedResponse({ description: 'Document recorded.' })
  uploadDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: UploadAssociationDocumentDto,
  ) {
    return this.associationsService.uploadDocument(id, request.auth!.userId!, dto);
  }

  /*
  |--------------------------------------------------------------------------
  | 3. Members & Board Governance
  |--------------------------------------------------------------------------
  */

  @Get(':id/members')
  @RequireAnyPermissions(
    PERMISSIONS.ASSOCIATIONS.READ_SELF,
    PERMISSIONS.ASSOCIATIONS.READ,
  )
  @AuthorizationScope({
    resource: 'association',
    resourceIdParam: 'id',
  })
  @ApiOperation({
    summary: 'List all association members and board officers',
    description:
      'Allows the President, members, or consular agents to view the complete roster of members and officers.',
  })
  @ApiOkResponse({ description: 'List of association members.' })
  getMembers(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.associationsService.getMembers(
      id,
      request.auth!.userId!,
    );
  }

  @Post(':id/members')
  @RequirePermissions(PERMISSIONS.ASSOCIATIONS.UPDATE_SELF)
  @ApiOperation({
    summary: 'Add a new member or board officer',
    description:
      'Restricted to the legal representative / president. The target user must be registered on the platform.',
  })
  @ApiCreatedResponse({ description: 'Member added successfully.' })
  addMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: AddAssociationMemberDto,
  ) {
    return this.associationsService.addMember(id, request.auth!.userId!, dto);
  }

  @Patch(':id/members/:membershipId')
  @RequirePermissions(PERMISSIONS.ASSOCIATIONS.UPDATE_SELF)
  @ApiOperation({
    summary: 'Update the role or title of an association member',
  })
  @ApiOkResponse({ description: 'Member updated.' })
  updateMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('membershipId', ParseUUIDPipe) membershipId: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateAssociationMemberDto,
  ) {
    return this.associationsService.updateMember(
      id,
      membershipId,
      request.auth!.userId!,
      dto,
    );
  }

  @Delete(':id/members/:membershipId')
  @RequirePermissions(PERMISSIONS.ASSOCIATIONS.UPDATE_SELF)
  @ApiOperation({
    summary: 'Remove or revoke a board member from the association',
  })
  @ApiOkResponse({ description: 'Member revoked successfully.' })
  removeMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('membershipId', ParseUUIDPipe) membershipId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.associationsService.removeMember(id, membershipId, request.auth!.userId!);
  }
}
