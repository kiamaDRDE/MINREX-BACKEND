import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';

import {
  AssignmentStatus,
  DiplomaticPostStatus,
  RoleScope,
  ServiceStatus,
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

import {
  SYSTEM_ROLE_CODES,
} from '../authorization/constants/system-roles.constants.js';

import {
  AssignRoleDto,
} from './dto/assign-role.dto.js';

import {
  NotificationEventBusService,
} from '../../notifications/services/notification-event-bus.service.js';

@Injectable()
export class AccessService {
  constructor(
    private readonly prisma:
      PrismaService,
    private readonly notifications:
      NotificationEventBusService,
    @Optional()
    private readonly i18n?: I18nService,
    @Optional()
    private readonly dynamicTranslation?: DynamicTranslationService,
  ) {}

  /*
  |--------------------------------------------------------------------------
  | ROLES
  |--------------------------------------------------------------------------
  */

  async findRoles() {
    const roles =
      await this.prisma.role.findMany({
        where: {
          isActive:
            true,
        },

        orderBy: {
          name:
            'asc',
        },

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

          isActive:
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
      });

    const mappedRoles = roles.map((role) => ({
      id: role.id,
      code: role.code,
      name: this.i18n
        ? this.i18n.translateRoleName(role.code, role.name)
        : role.name,
      description: this.i18n
        ? this.i18n.translateRoleDescription(role.code, role.description)
        : role.description,
      scope: role.scope,
      isSystem: role.isSystem,
      isActive: role.isActive,
      permissions: role.permissions.map(({ permission }) => ({
        ...permission,
        name: this.i18n
          ? this.i18n.translatePermissionName(permission.code, permission.name)
          : permission.name,
        description: this.i18n
          ? this.i18n.translatePermissionDescription(
              permission.code,
              permission.description,
            )
          : permission.description,
      })),
    }));

    // Fallback dynamique uniquement pour les rôles personnalisés absents du dictionnaire statique
    if (this.dynamicTranslation && this.i18n) {
      const customRoles = mappedRoles.filter(
        (role) =>
          !this.i18n!.hasRoleTranslation(role.code) ||
          (role.description &&
            !this.i18n!.hasRoleDescriptionTranslation(role.code)),
      );
      if (customRoles.length > 0) {
        const translatedCustom = await this.dynamicTranslation.translateObjects(
          customRoles,
          ['name', 'description'],
          { scope: 'SHARED' },
        );
        const byId = new Map(translatedCustom.map((r) => [r.id, r]));
        return {
          items: mappedRoles.map((role) => {
            const tr = byId.get(role.id);
            if (!tr) return role;
            return {
              ...role,
              name: this.i18n!.hasRoleTranslation(role.code)
                ? role.name
                : tr.name,
              description: this.i18n!.hasRoleDescriptionTranslation(role.code)
                ? role.description
                : tr.description,
            };
          }),
        };
      }
    }

    return {
      items: mappedRoles,
    };
  }

  /*
  |--------------------------------------------------------------------------
  | PERMISSIONS
  |--------------------------------------------------------------------------
  */

  async findPermissions() {
    const permissions =
      await this.prisma.permission.findMany({
        orderBy: {
          code:
            'asc',
        },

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
      });

    const mappedPermissions = permissions.map((permission) => ({
      ...permission,
      name: this.i18n
        ? this.i18n.translatePermissionName(permission.code, permission.name)
        : permission.name,
      description: this.i18n
        ? this.i18n.translatePermissionDescription(
            permission.code,
            permission.description,
          )
        : permission.description,
    }));

    if (this.dynamicTranslation && this.i18n) {
      const customPerms = mappedPermissions.filter(
        (perm) =>
          !this.i18n!.hasPermissionTranslation(perm.code) ||
          (perm.description &&
            !this.i18n!.hasPermissionDescriptionTranslation(perm.code)),
      );
      if (customPerms.length > 0) {
        const translatedCustom = await this.dynamicTranslation.translateObjects(
          customPerms,
          ['name', 'description'],
          { scope: 'SHARED' },
        );
        const byId = new Map(translatedCustom.map((p) => [p.id, p]));
        return {
          items: mappedPermissions.map((perm) => {
            const tr = byId.get(perm.id);
            if (!tr) return perm;
            return {
              ...perm,
              name: this.i18n!.hasPermissionTranslation(perm.code)
                ? perm.name
                : tr.name,
              description: this.i18n!.hasPermissionDescriptionTranslation(
                perm.code,
              )
                ? perm.description
                : tr.description,
            };
          }),
        };
      }
    }

    return {
      items: mappedPermissions,
    };
  }

  /*
  |--------------------------------------------------------------------------
  | USER ROLE ASSIGNMENTS
  |--------------------------------------------------------------------------
  */

  async findUserAssignments(
    userId: string,
  ) {
    const user =
      await this.prisma.user.findUnique({
        where: {
          id:
            userId,
        },

        select: {
          id:
            true,

          email:
            true,

          username:
            true,

          status:
            true,

          profile: {
            select: {
              firstName:
                true,

              lastName:
                true,

              displayName:
                true,
            },
          },
        },
      });

    if (!user) {
      throw new NotFoundException(
        'User not found.',
      );
    }

    const assignments =
      await this.prisma.userRoleAssignment.findMany({
        where: {
          userId,
        },

        orderBy: {
          assignedAt:
            'desc',
        },

        select: {
          id:
            true,

          isActive:
            true,

          assignedAt:
            true,

          expiresAt:
            true,

          createdAt:
            true,

          updatedAt:
            true,

          postId:
            true,

          serviceId:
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

              isActive:
                true,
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

              status:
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

              status:
                true,
            },
          },
        },
      });

    return {
      user,
      assignments: assignments.map((assignment) => ({
        ...assignment,
        role: {
          ...assignment.role,
          name: this.i18n
            ? this.i18n.translateRoleName(
                assignment.role.code,
                assignment.role.name,
              )
            : assignment.role.name,
          description: this.i18n
            ? this.i18n.translateRoleDescription(
                assignment.role.code,
                assignment.role.description,
              )
            : assignment.role.description,
        },
      })),
    };
  }

  /*
  |--------------------------------------------------------------------------
  | ASSIGN ROLE
  |--------------------------------------------------------------------------
  */

  async assignRole(
    userId: string,
    dto:
      AssignRoleDto,
  ) {
    /*
     * User validation.
     */
    const user =
      await this.prisma.user.findUnique({
        where: {
          id:
            userId,
        },

        select: {
          id:
            true,

          status:
            true,
        },
      });

    if (!user) {
      throw new NotFoundException(
        'User not found.',
      );
    }

    /*
     * Role validation.
     */
    const role =
      await this.prisma.role.findUnique({
        where: {
          code:
            dto.roleCode,
        },

        select: {
          id:
            true,

          code:
            true,

          name:
            true,

          scope:
            true,

          isSystem:
            true,

          isActive:
            true,
        },
      });

    if (
      !role ||
      !role.isActive
    ) {
      throw new NotFoundException(
        'Role not found or inactive.',
      );
    }

    /*
     * Expiration date validation.
     */
    let expiresAt:
      Date | null = null;

    if (
      dto.expiresAt
    ) {
      expiresAt =
        new Date(
          dto.expiresAt,
        );

      if (
        expiresAt <=
        new Date()
      ) {
        throw new BadRequestException(
          'Role assignment expiration date must be in the future.',
        );
      }
    }

    let postId:
      string | null = null;

    let serviceId:
      string | null = null;

    /*
     * GLOBAL ROLE
     *
     * GLOBAL roles must not contain
     * diplomatic post or service context.
     */
    if (
      role.scope ===
      RoleScope.GLOBAL
    ) {
      if (
        dto.postId ||
        dto.serviceId
      ) {
        throw new BadRequestException(
          'GLOBAL roles cannot be assigned to a diplomatic post or service.',
        );
      }
    }

    /*
     * POST ROLE
     */
    if (
      role.scope ===
      RoleScope.POST
    ) {
      if (
        !dto.postId
      ) {
        throw new BadRequestException(
          'A diplomatic post is required for a POST scoped role.',
        );
      }

      if (
        dto.serviceId
      ) {
        throw new BadRequestException(
          'A POST scoped role cannot contain a service.',
        );
      }

      const post =
        await this.prisma.diplomaticPost.findUnique({
          where: {
            id:
              dto.postId,
          },

          select: {
            id:
              true,

            status:
              true,
          },
        });

      if (!post) {
        throw new NotFoundException(
          'Diplomatic post not found.',
        );
      }

      if (
        post.status !==
        DiplomaticPostStatus.ACTIVE
      ) {
        throw new BadRequestException(
          'The diplomatic post is not active.',
        );
      }

      postId =
        post.id;
    }

    /*
     * SERVICE ROLE
     *
     * The diplomatic post is derived from
     * the service to guarantee consistency.
     */
    if (
      role.scope ===
      RoleScope.SERVICE
    ) {
      if (
        !dto.serviceId
      ) {
        throw new BadRequestException(
          'A service is required for a SERVICE scoped role.',
        );
      }

      const service =
        await this.prisma.service.findUnique({
          where: {
            id:
              dto.serviceId,
          },

          select: {
            id:
              true,

            postId:
              true,

            status:
              true,

            post: {
              select: {
                id:
                  true,

                status:
                  true,
              },
            },
          },
        });

      if (!service) {
        throw new NotFoundException(
          'Service not found.',
        );
      }

      if (
        service.status !==
        ServiceStatus.ACTIVE
      ) {
        throw new BadRequestException(
          'The service is not active.',
        );
      }

      if (
        service.post.status !==
        DiplomaticPostStatus.ACTIVE
      ) {
        throw new BadRequestException(
          'The diplomatic post associated with this service is not active.',
        );
      }

      /*
       * If the frontend also sends postId,
       * it must correspond to the service.
       */
      if (
        dto.postId &&
        dto.postId !==
          service.postId
      ) {
        throw new BadRequestException(
          'The selected service does not belong to the selected diplomatic post.',
        );
      }

      postId =
        service.postId;

      serviceId =
        service.id;
    }

    const now =
      new Date();

    /*
     * Avoid duplicate currently valid
     * role assignments.
     */
    const existingAssignment =
      await this.prisma.userRoleAssignment.findFirst({
        where: {
          userId,

          roleId:
            role.id,

          postId,

          serviceId,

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
        },

        select: {
          id:
            true,
        },
      });

    if (
      existingAssignment
    ) {
      throw new ConflictException(
        'This user already has an active assignment for this role and scope.',
      );
    }

    const assignment = await this.prisma.$transaction(async (tx) => {
      const created = await tx.userRoleAssignment.create({
        data: {
          userId,
          roleId: role.id,
          postId,
          serviceId,
          expiresAt,
          isActive: true,
        },
        select: {
          id: true,
          userId: true,
          postId: true,
          serviceId: true,
          isActive: true,
          assignedAt: true,
          expiresAt: true,
          role: {
            select: {
              id: true,
              code: true,
              name: true,
              scope: true,
            },
          },
          post: {
            select: {
              id: true,
              code: true,
              name: true,
            },
          },
          service: {
            select: {
              id: true,
              code: true,
              name: true,
            },
          },
        },
      });

      // Keep userPostAssignment synchronized for POST-scoped roles so dossier assignment works immediately
      if (role.scope === RoleScope.POST && postId) {
        const existingPostAssignment = await tx.userPostAssignment.findFirst({
          where: { userId, postId },
          orderBy: { createdAt: 'desc' },
          select: { id: true, status: true },
        });

        if (existingPostAssignment) {
          if (existingPostAssignment.status !== AssignmentStatus.ACTIVE) {
            await tx.userPostAssignment.update({
              where: { id: existingPostAssignment.id },
              data: {
                status: AssignmentStatus.ACTIVE,
                endedAt: null,
                ...(serviceId ? { serviceId } : {}),
              },
            });
          }
        } else {
          await tx.userPostAssignment.create({
            data: {
              userId,
              postId,
              serviceId: serviceId ?? null,
              status: AssignmentStatus.ACTIVE,
            },
          });
        }
      }

      return created;
    });

    await this.notifications.emitToUser(
      userId,
      {
        type: 'SYSTEM_SECURITY',
        title: 'Modification de vos accès',
        message: 'Vos autorisations sur la plateforme MINREX ont été modifiées.',
        priority: 'HIGH',
      },
    );

    return {
      assignment,
    };
  }

  /*
  |--------------------------------------------------------------------------
  | DEACTIVATE ASSIGNMENT
  |--------------------------------------------------------------------------
  */

  async deactivateAssignment(
    assignmentId: string,
    actorUserId: string,
  ) {
    const assignment =
      await this.prisma.userRoleAssignment.findUnique({
        where: {
          id:
            assignmentId,
        },

        select: {
          id:
            true,

          userId:
            true,

          postId:
            true,

          isActive:
            true,

          role: {
            select: {
              code:
                true,

              name:
                true,

              scope:
                true,
            },
          },
        },
      });

    if (!assignment) {
      throw new NotFoundException(
        'Role assignment not found.',
      );
    }

    /*
     * Prevent the connected platform
     * administrator from removing their own
     * administrator access accidentally.
     */
    if (
      assignment.userId ===
        actorUserId &&
      assignment.role.code ===
        SYSTEM_ROLE_CODES.PLATFORM_ADMIN
    ) {
      throw new BadRequestException(
        'You cannot deactivate your own platform administrator assignment.',
      );
    }

    if (
      assignment.isActive
    ) {
      await this.prisma.$transaction(async (tx) => {
        await tx.userRoleAssignment.update({
          where: {
            id: assignmentId,
          },
          data: {
            isActive: false,
          },
        });

        if (assignment.postId && assignment.role.scope === RoleScope.POST) {
          const remainingActive = await tx.userRoleAssignment.count({
            where: {
              userId: assignment.userId,
              postId: assignment.postId,
              isActive: true,
              role: { scope: RoleScope.POST },
            },
          });

          if (remainingActive === 0) {
            await tx.userPostAssignment.updateMany({
              where: {
                userId: assignment.userId,
                postId: assignment.postId,
                status: AssignmentStatus.ACTIVE,
              },
              data: {
                status: AssignmentStatus.INACTIVE,
                endedAt: new Date(),
              },
            });
          }
        }
      });

      await this.notifications.emitToUser(
        assignment.userId,
        {
          type: 'SYSTEM_SECURITY',
          title: 'Modification de vos accès',
          message: 'Vos autorisations sur la plateforme MINREX ont été modifiées.',
          priority: 'HIGH',
        },
      );
    }

    return {
      assignmentId,

      isActive:
        false,
    };
  }

  /*
  |--------------------------------------------------------------------------
  | REACTIVATE ASSIGNMENT
  |--------------------------------------------------------------------------
  */

  async reactivateAssignment(assignmentId: string) {
    const assignment = await this.prisma.userRoleAssignment.findUnique({
      where: { id: assignmentId },
      select: {
        id: true,
        userId: true,
        roleId: true,
        postId: true,
        serviceId: true,
        isActive: true,
        role: {
          select: {
            code: true,
            name: true,
            scope: true,
            isActive: true,
          },
        },
        post: {
          select: {
            id: true,
            status: true,
          },
        },
      },
    });

    if (!assignment) {
      throw new NotFoundException('Role assignment not found.');
    }

    if (!assignment.role.isActive) {
      throw new BadRequestException(
        'Cannot reactivate an assignment for an inactive role.',
      );
    }

    if (
      assignment.postId &&
      assignment.post &&
      assignment.post.status !== DiplomaticPostStatus.ACTIVE
    ) {
      throw new BadRequestException(
        'Cannot reactivate an assignment for an inactive diplomatic post.',
      );
    }

    if (!assignment.isActive) {
      const duplicate = await this.prisma.userRoleAssignment.findFirst({
        where: {
          id: { not: assignment.id },
          userId: assignment.userId,
          roleId: assignment.roleId,
          postId: assignment.postId,
          serviceId: assignment.serviceId,
          isActive: true,
        },
        select: { id: true },
      });

      if (duplicate) {
        throw new ConflictException(
          'This user already has an active assignment for this role and scope.',
        );
      }

      await this.prisma.$transaction(async (tx) => {
        await tx.userRoleAssignment.update({
          where: { id: assignment.id },
          data: { isActive: true, expiresAt: null },
        });

        if (assignment.role.scope === RoleScope.POST && assignment.postId) {
          const existingPostAssignment = await tx.userPostAssignment.findFirst({
            where: {
              userId: assignment.userId,
              postId: assignment.postId,
            },
            orderBy: { createdAt: 'desc' },
            select: { id: true, status: true },
          });

          if (existingPostAssignment) {
            if (existingPostAssignment.status !== AssignmentStatus.ACTIVE) {
              await tx.userPostAssignment.update({
                where: { id: existingPostAssignment.id },
                data: {
                  status: AssignmentStatus.ACTIVE,
                  endedAt: null,
                },
              });
            }
          } else {
            await tx.userPostAssignment.create({
              data: {
                userId: assignment.userId,
                postId: assignment.postId,
                serviceId: assignment.serviceId ?? null,
                status: AssignmentStatus.ACTIVE,
              },
            });
          }
        }
      });

      await this.notifications.emitToUser(assignment.userId, {
        type: 'SYSTEM_SECURITY',
        title: 'Modification de vos accès',
        message: 'Vos autorisations sur la plateforme MINREX ont été rétablies.',
        priority: 'HIGH',
      });
    }

    return {
      assignmentId,
      isActive: true,
    };
  }
}