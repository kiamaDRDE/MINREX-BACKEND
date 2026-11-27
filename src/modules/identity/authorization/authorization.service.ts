import { Injectable, Optional } from '@nestjs/common';

import {
  RoleScope,
} from '../../../generated/prisma/enums.js';

import {
  PrismaService,
} from '../../../infrastructure/database/prisma.service.js';
import {
  DynamicTranslationService,
} from '../../../infrastructure/i18n/dynamic-translation.service.js';
import {
  I18nService,
} from '../../../infrastructure/i18n/i18n.service.js';

import type {
  AuthorizationContext,
} from './interfaces/authorization-context.interface.js';

@Injectable()
export class AuthorizationService {
  constructor(
    private readonly prisma:
      PrismaService,
    @Optional()
    private readonly i18n?: I18nService,
    @Optional()
    private readonly dynamicTranslation?: DynamicTranslationService,
  ) {}

  /*
  |--------------------------------------------------------------------------
  | CHECK REQUIRED PERMISSIONS
  |--------------------------------------------------------------------------
  */

  async hasAllPermissions(
    userId: string,
    requiredPermissions: string[],
    context: AuthorizationContext = {},
  ): Promise<boolean> {
    if (
      requiredPermissions.length === 0
    ) {
      return true;
    }

    const now =
      new Date();

    const assignments =
      await this.prisma.userRoleAssignment.findMany({
        where: {
          userId,

          isActive:
            true,

          OR: [
            {
              expiresAt:
                null,
            },

            {
              expiresAt: {
                gt:
                  now,
              },
            },
          ],

          role: {
            isActive:
              true,
          },
        },

        select: {
          postId:
            true,

          serviceId:
            true,

          role: {
            select: {
              scope:
                true,

              permissions: {
                select: {
                  permission: {
                    select: {
                      code:
                        true,
                    },
                  },
                },
              },
            },
          },
        },
      });

    const grantedPermissions =
      new Set<string>();

    for (
      const assignment
      of assignments
    ) {
      if (
        !this.assignmentMatchesContext(
          assignment.role.scope,
          assignment.postId,
          assignment.serviceId,
          context,
        )
      ) {
        continue;
      }

      for (
        const rolePermission
        of assignment.role.permissions
      ) {
        grantedPermissions.add(
          rolePermission.permission.code,
        );
      }
    }

    return requiredPermissions.every(
      (permission) =>
        grantedPermissions.has(
          permission,
        ),
    );
  }
  
  async hasAnyPermission(
    userId: string,
    requiredPermissions: string[],
    context: AuthorizationContext = {},
  ): Promise<boolean> {
    if (requiredPermissions.length === 0) {
      return true;
    }
  
    for (const permission of requiredPermissions) {
      const authorized = await this.hasAllPermissions(
        userId,
        [permission],
        context,
      );
  
      if (authorized) {
        return true;
      }
    }
  
    return false;
  }
  
  /**
   * Retourne les postes autorisés pour une permission précise.
   *
   * Un rôle GLOBAL ne donne accès à tous les postes que s'il
   * possède lui-même la permission demandée.
   */
  async getPostScopeForPermission(
    userId: string,
    permissionCode: string,
  ): Promise<{
    isGlobal: boolean;
    postIds: string[];
  }> {
    const now = new Date();
  
    const assignments =
      await this.prisma.userRoleAssignment.findMany({
        where: {
          userId,
          isActive: true,
  
          OR: [
            { expiresAt: null },
            { expiresAt: { gt: now } },
          ],
  
          role: {
            isActive: true,
            permissions: {
              some: {
                permission: {
                  code: permissionCode,
                },
              },
            },
          },
        },
  
        select: {
          postId: true,
  
          role: {
            select: {
              scope: true,
            },
          },
        },
      });
  
    const isGlobal = assignments.some(
      (assignment) =>
        assignment.role.scope === RoleScope.GLOBAL,
    );
  
    const postIds = [
      ...new Set(
        assignments
          .filter(
            (assignment) =>
              assignment.role.scope === RoleScope.POST &&
              Boolean(assignment.postId),
          )
          .map((assignment) => assignment.postId!)
      ),
    ];
  
    return {
      isGlobal,
      postIds,
    };
  }
  
  /**
   * Résout le poste associé à une ressource.
   *
   * La valeur provient de la base de données et non
   * d'un paramètre de poste librement fourni par le client.
   */
  async resolveResourceContext(
    resource: 'association' | 'publication',
    resourceId: string,
  ): Promise<AuthorizationContext> {
    if (resource === 'association') {
      const association =
        await this.prisma.association.findUnique({
          where: {
            id: resourceId,
          },
          select: {
            diplomaticPostId: true,
          },
        });
  
      return association
        ? { postId: association.diplomaticPostId }
        : {};
    }
  
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        resourceId,
      );
  
    const publication =
      await this.prisma.publication.findFirst({
        where: isUuid
          ? { id: resourceId }
          : { slug: resourceId },
  
        select: {
          diplomaticPostId: true,
        },
      });
  
    return publication?.diplomaticPostId
      ? { postId: publication.diplomaticPostId }
      : {};
  }

  /*
  |--------------------------------------------------------------------------
  | CURRENT USER AUTHORIZATION CONTEXT
  |--------------------------------------------------------------------------
  |
  | Used primarily by:
  |
  | GET /api/v1/auth/me
  |
  | The frontend receives:
  |
  | - roles
  | - permissions
  | - role scopes
  | - diplomatic post context
  | - service context
  |
  | Authorization is still enforced by the backend.
  |
  */

  async getUserAuthorizationContext(
    userId: string,
  ) {
    const now =
      new Date();

    const assignments =
      await this.prisma.userRoleAssignment.findMany({
        where: {
          userId,

          isActive:
            true,

          OR: [
            {
              expiresAt:
                null,
            },

            {
              expiresAt: {
                gt:
                  now,
              },
            },
          ],

          role: {
            isActive:
              true,
          },
        },

        orderBy: {
          assignedAt:
            'asc',
        },

        select: {
          id:
            true,

          postId:
            true,

          serviceId:
            true,

          assignedAt:
            true,

          expiresAt:
            true,

          role: {
            select: {
              id:
                true,

              code:
                true,

              name:
                true,

              description:
                true,

              scope:
                true,

              isSystem:
                true,

              permissions: {
                orderBy: {
                  permission: {
                    code:
                      'asc',
                  },
                },

                select: {
                  permission: {
                    select: {
                      id:
                        true,

                      code:
                        true,

                      name:
                        true,

                      description:
                        true,
                    },
                  },
                },
              },
            },
          },

          post: {
            select: {
              id:
                true,

              code:
                true,

              name:
                true,
            },
          },

          service: {
            select: {
              id:
                true,

              code:
                true,

              name:
                true,
            },
          },
        },
      });

    /*
     * Flat permission collection.
     *
     * This is convenient for frontend UX:
     *
     * can("identity.users.read")
     *
     * However, the frontend MUST NOT interpret
     * this list as authorization for every post
     * or service.
     *
     * Backend guards remain responsible for
     * scope-aware security.
     */
    const permissionCodes =
      new Set<string>();

    for (
      const assignment
      of assignments
    ) {
      for (
        const rolePermission
        of assignment.role.permissions
      ) {
        permissionCodes.add(
          rolePermission.permission.code,
        );
      }
    }

    const customTexts = new Set<string>();
    if (this.dynamicTranslation) {
      for (const assignment of assignments) {
        if (!this.i18n?.hasRoleTranslation(assignment.role.code)) {
          if (assignment.role.name) customTexts.add(assignment.role.name);
        }
        if (
          assignment.role.description &&
          !this.i18n?.hasRoleDescriptionTranslation(assignment.role.code)
        ) {
          customTexts.add(assignment.role.description);
        }
        for (const { permission } of assignment.role.permissions) {
          if (!this.i18n?.hasPermissionTranslation(permission.code)) {
            if (permission.name) customTexts.add(permission.name);
          }
          if (
            permission.description &&
            !this.i18n?.hasPermissionDescriptionTranslation(permission.code)
          ) {
            customTexts.add(permission.description);
          }
        }
      }
    }

    const customList = Array.from(customTexts);
    const translatedCustomList =
      customList.length > 0 && this.dynamicTranslation
        ? await this.dynamicTranslation.translateBatch(customList, {
            scope: 'SHARED',
          })
        : customList;
    const customMap = new Map<string, string>();
    customList.forEach((src, idx) => {
      customMap.set(src, translatedCustomList[idx] ?? src);
    });

    return {
      permissions:
        Array.from(
          permissionCodes,
        ).sort(),

      assignments:
        assignments.map(
          (assignment) => ({
            id:
              assignment.id,

            assignedAt:
              assignment.assignedAt,

            expiresAt:
              assignment.expiresAt,

            postId:
              assignment.postId,

            serviceId:
              assignment.serviceId,

            role: {
              id:
                assignment.role.id,

              code:
                assignment.role.code,

              name: this.i18n?.hasRoleTranslation(assignment.role.code)
                ? this.i18n.translateRoleName(
                    assignment.role.code,
                    assignment.role.name,
                  )
                : (customMap.get(assignment.role.name) ??
                  assignment.role.name),

              description: this.i18n?.hasRoleDescriptionTranslation(
                assignment.role.code,
              )
                ? this.i18n.translateRoleDescription(
                    assignment.role.code,
                    assignment.role.description,
                  )
                : assignment.role.description
                  ? (customMap.get(assignment.role.description) ??
                    assignment.role.description)
                  : assignment.role.description,

              scope:
                assignment.role.scope,

              isSystem:
                assignment.role.isSystem,
            },

            post:
              assignment.post,

            service:
              assignment.service,

            permissions:
              assignment.role.permissions.map(
                ({
                  permission,
                }) => ({
                  ...permission,
                  name: this.i18n?.hasPermissionTranslation(permission.code)
                    ? this.i18n.translatePermissionName(
                        permission.code,
                        permission.name,
                      )
                    : (customMap.get(permission.name) ?? permission.name),
                  description: this.i18n?.hasPermissionDescriptionTranslation(
                    permission.code,
                  )
                    ? this.i18n.translatePermissionDescription(
                        permission.code,
                        permission.description,
                      )
                    : permission.description
                      ? (customMap.get(permission.description) ??
                        permission.description)
                      : permission.description,
                }),
              ),
          }),
        ),
    };
  }

  /*
  |--------------------------------------------------------------------------
  | SCOPE MATCHING
  |--------------------------------------------------------------------------
  */

  private assignmentMatchesContext(
    roleScope:
      RoleScope,

    assignmentPostId:
      string | null,

    assignmentServiceId:
      string | null,

    context:
      AuthorizationContext,
  ): boolean {
    /*
     * GLOBAL roles can operate independently
     * of a diplomatic post or service.
     */
    if (
      roleScope ===
      RoleScope.GLOBAL
    ) {
      return true;
    }

    /*
     * POST-scoped role.
     */
    if (roleScope === RoleScope.POST) {
      if (context.allowAnyPost) {
        return Boolean(assignmentPostId);
      }
    
      return (
        Boolean(context.postId) &&
        assignmentPostId === context.postId
      );
    }

    /*
     * SERVICE-scoped role.
     */
    if (
      roleScope ===
      RoleScope.SERVICE
    ) {
      if (
        !context.serviceId ||
        assignmentServiceId !==
          context.serviceId
      ) {
        return false;
      }

      if (
        context.postId &&
        assignmentPostId !==
          context.postId
      ) {
        return false;
      }

      return true;
    }

    return false;
  }
}