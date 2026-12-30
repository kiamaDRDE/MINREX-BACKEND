import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  AssociationCategory,
  AssociationHistoryAction,
  AssociationMemberRole,
  AssociationStatus,
  DiplomaticPostStatus,
} from '../../generated/prisma/enums.js';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { DynamicTranslationService } from '../../infrastructure/i18n/dynamic-translation.service.js';
import { I18nService } from '../../infrastructure/i18n/i18n.service.js';
import { NotificationEventBusService } from '../notifications/services/notification-event-bus.service.js';
import {
  AddAssociationMemberDto,
  UpdateAssociationMemberDto,
} from './dto/add-association-member.dto.js';
import { CreateAssociationDto } from './dto/create-association.dto.js';
import { QueryAssociationsDto } from './dto/query-associations.dto.js';
import {
  RejectAssociationDto,
  RequestCorrectionDto,
  SuspendAssociationDto,
} from './dto/review-association.dto.js';
import { UpdateAssociationDto } from './dto/update-association.dto.js';
import { UploadAssociationDocumentDto } from './dto/upload-association-doc.dto.js';
import {
  AssociationDocumentStorageService,
  type UploadedAssociationFile,
} from './documents/association-document-storage.service.js';
import {
  AuthorizationService,
} from '../identity/authorization/authorization.service.js';

import {
  PERMISSIONS,
} from '../identity/authorization/constants/permissions.constants.js';

@Injectable()
export class AssociationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationEventBusService,
    private readonly authorizationService: AuthorizationService,
    private readonly documentStorage: AssociationDocumentStorageService,
    @Optional() private readonly i18n?: I18nService,
    @Optional()
    private readonly dynamicTranslation?: DynamicTranslationService,
  ) {}

  /**
   * 1. Création d'un brouillon d'association (Citoyen)
   */
  async createAssociation(userId: string, dto: CreateAssociationDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true },
    });

    if (!user) {
      throw new NotFoundException('Utilisateur introuvable.');
    }

    const country = await this.prisma.country.findUnique({
      where: { id: dto.countryId },
      select: { id: true, iso2Code: true, name: true, isActive: true },
    });

    if (!country || !country.isActive) {
      throw new BadRequestException('Le pays sélectionné est invalide ou inactif.');
    }

    // Résolution du poste diplomatique compétent
    const now = new Date();
    const coverages = await this.prisma.postCoverage.findMany({
      where: {
        countryId: dto.countryId,
        startDate: { lte: now },
        OR: [{ endDate: null }, { endDate: { gte: now } }],
        post: { status: DiplomaticPostStatus.ACTIVE },
      },
      select: { postId: true, post: { select: { id: true, city: true, code: true } } },
      orderBy: { startDate: 'desc' },
    });

    if (coverages.length === 0) {
      throw new BadRequestException(
        'Aucun poste diplomatique ou consulaire camerounais n’est actuellement compétent pour ce pays.',
      );
    }

    // Si une ville correspond à un consulat de proximité (ex: Marseille pour le Sud de la France)
    let selectedPostId = coverages[0]!.postId;
    const cityClean = dto.city.trim().toLowerCase();
    const specificPost = coverages.find(
      (c) => c.post.city && cityClean.includes(c.post.city.toLowerCase()),
    );
    if (specificPost) {
      selectedPostId = specificPost.postId;
    }

    // Génération du code unique : ASSOC-CMR-[ISO2]-[ANNEE]-[RANDOM]
    const year = new Date().getFullYear();
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const code = `ASSOC-CMR-${country.iso2Code.toUpperCase()}-${year}-${randomSuffix}`;

    const creationDate = dto.creationDate ? new Date(dto.creationDate) : null;

    return this.prisma.$transaction(async (tx) => {
      const association = await tx.association.create({
        data: {
          code,
          name: dto.name,
          acronym: dto.acronym,
          category: dto.category ?? AssociationCategory.COMMUNITY,
          description: dto.description,
          objectives: dto.objectives,
          creationDate,
          countryId: dto.countryId,
          city: dto.city,
          address: dto.address,
          postalCode: dto.postalCode,
          email: dto.email,
          phone: dto.phone,
          websiteUrl: dto.websiteUrl,
          logoUrl: dto.logoUrl,
          diplomaticPostId: selectedPostId,
          creatorId: userId,
          status: AssociationStatus.DRAFT,
        },
      });

      // Rattachement du créateur comme Président / Responsable légal
      await tx.associationMembership.create({
        data: {
          associationId: association.id,
          userId,
          role: dto.myRoleInAssociation ?? AssociationMemberRole.PRESIDENT,
          isLegalRepresentative: true,
          title: dto.myTitleInAssociation ?? 'Président Fondateur',
        },
      });

      // Historique initial
      await tx.associationHistory.create({
        data: {
          associationId: association.id,
          actorId: userId,
          action: AssociationHistoryAction.CREATED,
          toStatus: AssociationStatus.DRAFT,
          comment: 'Création du dossier d’association (Brouillon).',
        },
      });

      return association;
    });
  }

  /**
   * 2. Liste des associations de l'utilisateur connecté
   */
  async getMyAssociations(userId: string) {
    return this.prisma.association.findMany({
      where: {
        OR: [
          { creatorId: userId },
          { memberships: { some: { userId } } },
        ],
      },
      include: {
        country: { select: { id: true, name: true, iso2Code: true } },
        diplomaticPost: { select: { id: true, name: true, city: true, code: true } },
        memberships: {
          where: { userId },
          select: { role: true, isLegalRepresentative: true, title: true },
        },
        _count: { select: { documents: true, memberships: true } },
      },
      orderBy: { updatedAt: 'desc' },
      take: 100,
    });
  }

  /**
   * 3. Détail complet d'une association
   */
  async getAssociationById(
    id: string,
    userId?: string,
  ) {
    const association =
      await this.prisma.association.findUnique({
        where: { id },
  
        include: {
          country: {
            select: {
              id: true,
              name: true,
              iso2Code: true,
            },
          },
  
          diplomaticPost: {
            select: {
              id: true,
              name: true,
              city: true,
              code: true,
            },
          },
  
          memberships: {
            include: {
              user: {
                select: {
                  id: true,
                  email: true,
                  profile: {
                    select: {
                      firstName: true,
                      lastName: true,
                      photoUrl: true,
                    },
                  },
                },
              },
            },
  
            orderBy: {
              joinedAt: 'asc',
            },
          },
        },
      });
  
    if (!association) {
      throw new NotFoundException(
        'Association introuvable.',
      );
    }
  
    const membership =
      association.memberships.find(
        (item) =>
          item.userId === userId &&
          item.isActive,
      );
  
    const isOwner =
      association.creatorId === userId;
  
    const isStaff = userId
      ? await this.authorizationService.hasAllPermissions(
          userId,
          [PERMISSIONS.ASSOCIATIONS.READ],
          {
            postId: association.diplomaticPostId,
          },
        )
      : false;
  
    const isMember = Boolean(membership);
  
    if (
      association.status !== AssociationStatus.APPROVED &&
      !isStaff &&
      !isMember &&
      !isOwner
    ) {
      throw new ForbiddenException(
        'Cette association est en cours d’instruction et n’est pas encore publique.',
      );
    }
  
    const canSeeMembers =
      isStaff || isMember || isOwner;
  
    const canSeeSensitiveDocuments =
      isStaff ||
      isOwner ||
      Boolean(membership?.isLegalRepresentative);
  
    const [documents, history] =
      canSeeSensitiveDocuments
        ? await Promise.all([
            this.prisma.associationDocument.findMany({
              where: {
                associationId: id,
              },
  
              select: {
                id: true,
                type: true,
                title: true,
                fileUrl: true,
                fileSize: true,
                mimeType: true,
                createdAt: true,
              },
            }),
  
            this.prisma.associationHistory.findMany({
              where: {
                associationId: id,
              },
  
              orderBy: {
                createdAt: 'desc',
              },
  
              include: {
                actor: {
                  select: {
                    profile: {
                      select: {
                        firstName: true,
                        lastName: true,
                      },
                    },
                  },
                },
              },
            }),
          ])
        : [[], []];
  
    const [translatedAssociation] = this.dynamicTranslation
      ? await this.dynamicTranslation.translateObjects(
          [association],
          ['description', 'objectives', 'rejectionReason', 'suspensionReason'],
          { scope: 'SHARED' },
        )
      : [association];

    const localizedHistory = this.dynamicTranslation
      ? await this.dynamicTranslation.translateObjects(history, ['comment'], {
          scope: 'EPHEMERAL',
        })
      : history;

    const resolvedAssociation = translatedAssociation ?? association;

    return {
      ...resolvedAssociation,
      country: resolvedAssociation.country
        ? {
            ...resolvedAssociation.country,
            name: this.i18n
              ? this.i18n.translateCountryName(
                  resolvedAssociation.country.iso2Code,
                  resolvedAssociation.country.name,
                )
              : resolvedAssociation.country.name,
          }
        : resolvedAssociation.country,

      memberships: canSeeMembers
        ? resolvedAssociation.memberships
        : [],

      documents,
      history: localizedHistory,
    };
  }

  /**
   * 4. Mise à jour des informations de l'association
   */
  async updateAssociation(id: string, userId: string, dto: UpdateAssociationDto) {
    const association = await this.prisma.association.findUnique({
      where: { id },
      include: {
        memberships: { where: { userId, isActive: true } },
      },
    });

    if (!association) {
      throw new NotFoundException('Association introuvable.');
    }

    const membership = association.memberships[0];
    const isOwner = association.creatorId === userId;
    const isRep = membership?.isLegalRepresentative || isOwner;

    if (!isRep) {
      throw new ForbiddenException(
        'Seul le représentant légal ou le créateur peut modifier ce dossier.',
      );
    }

    if (
      association.status !== AssociationStatus.DRAFT &&
      association.status !== AssociationStatus.CORRECTION_REQUIRED
    ) {
      throw new BadRequestException(
        'Une association en cours d’instruction ou déjà approuvée ne peut être modifiée directement.',
      );
    }

    const data = Object.assign({}, dto) as Record<string, unknown>;
    if (dto.creationDate) {
      data.creationDate = new Date(dto.creationDate);
    }

    return this.prisma.association.update({
      where: { id },
      data,
    });
  }

  /**
   * 5. Soumission officielle pour instruction consulaire
   */
  async submitAssociation(id: string, userId: string) {
    const association = await this.prisma.association.findUnique({
      where: { id },
      include: {
        documents: true,
        memberships: { where: { userId } },
        diplomaticPost: { select: { name: true } },
      },
    });

    if (!association) {
      throw new NotFoundException('Association introuvable.');
    }

    const isMember = association.memberships.length > 0;
    if (association.creatorId !== userId && !isMember) {
      throw new ForbiddenException('Non autorisé à soumettre ce dossier.');
    }

    if (
      association.status !== AssociationStatus.DRAFT &&
      association.status !== AssociationStatus.CORRECTION_REQUIRED
    ) {
      throw new BadRequestException('Ce dossier a déjà été soumis pour validation.');
    }

    if (association.documents.length === 0) {
      throw new BadRequestException(
        'Vous devez téléverser au moins un document justificatif (statuts ou récépissé) avant de soumettre.',
      );
    }

    const isResubmission = association.status === AssociationStatus.CORRECTION_REQUIRED;

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.association.update({
        where: { id },
        data: {
          status: AssociationStatus.SUBMITTED,
          submissionDate: new Date(),
        },
      });

      await tx.associationHistory.create({
        data: {
          associationId: id,
          actorId: userId,
          action: isResubmission
            ? AssociationHistoryAction.RESUBMITTED
            : AssociationHistoryAction.SUBMITTED,
          fromStatus: association.status,
          toStatus: AssociationStatus.SUBMITTED,
          comment: isResubmission
            ? 'Dossier re-soumis après corrections demandées.'
            : 'Soumission officielle pour instruction consulaire.',
        },
      });

      await this.notifications.emitToUser(
        userId,
        {
          type: 'ASSOCIATION_STATUS',
          title: 'Demande d’homologation soumise',
          message:
            `Votre demande d’homologation pour "${association.name}" a été soumise.`,
          priority: 'NORMAL',
          actionUrl: `/espace/associations/${id}`,
        },
        tx,
      );

      await this.notifications.emitToPostRole(
        association.diplomaticPostId,
        ['CONSULAR_AGENT'],
        {
          type: 'ASSOCIATION_STATUS',
          title: 'Nouvelle demande d’association',
          message:
            'Une nouvelle demande d’homologation nécessite votre examen.',
          priority: 'NORMAL',
          actionUrl: '/agent-consulaire',
        },
        tx,
      );

      return res;
    });

    return updated;
  }

  /**
   * 6. Téléversement binaire sécurisé de pièces justificatives
   */
  async uploadDocument(
    associationId: string,
    userId: string,
    dto: UploadAssociationDocumentDto,
    file?: UploadedAssociationFile,
  ) {
    const association = await this.prisma.association.findUnique({
      where: { id: associationId },
      include: { memberships: { where: { userId, isActive: true } } },
    });

    if (!association) {
      throw new NotFoundException('Association introuvable.');
    }

    const isMember = association.memberships.length > 0;
    if (association.creatorId !== userId && !isMember) {
      throw new ForbiddenException('Non autorisé à ajouter un document.');
    }

    if (
      association.status !== AssociationStatus.DRAFT &&
      association.status !== AssociationStatus.CORRECTION_REQUIRED
    ) {
      throw new ConflictException(
        'Les pièces justificatives ne peuvent être ajoutées qu’en mode brouillon ou correction demandée.',
      );
    }

    const stored = await this.documentStorage.store(
      associationId,
      file as UploadedAssociationFile,
    );

    const documentId = randomUUID();
    const fileUrl = `/api/v1/associations/${associationId}/documents/${documentId}/file`;

    try {
      return await this.prisma.associationDocument.create({
        data: {
          id: documentId,
          associationId,
          type: dto.type.trim(),
          title: dto.title.trim(),
          fileUrl,
          fileKey: stored.storageKey,
          fileSize: stored.fileSize,
          mimeType: stored.mimeType,
          uploadedById: userId,
        },
        select: {
          id: true,
          associationId: true,
          type: true,
          title: true,
          fileUrl: true,
          fileSize: true,
          mimeType: true,
          createdAt: true,
        },
      });
    } catch (error) {
      await this.documentStorage.remove(stored.storageKey);
      throw error;
    }
  }

  /**
   * 6b. Téléchargement sécurisé d'une pièce justificative d'association
   */
  async getDocumentFile(
    associationId: string,
    documentId: string,
    userId: string,
  ) {
    const association = await this.prisma.association.findUnique({
      where: { id: associationId },
      select: {
        id: true,
        creatorId: true,
        diplomaticPostId: true,
        memberships: {
          where: { userId, isActive: true },
          select: { isLegalRepresentative: true },
        },
      },
    });

    if (!association) {
      throw new NotFoundException('Association introuvable.');
    }

    const isOwner = association.creatorId === userId;
    const isRep = Boolean(association.memberships[0]?.isLegalRepresentative);
    const isStaff = await this.authorizationService.hasAllPermissions(
      userId,
      [PERMISSIONS.ASSOCIATIONS.READ],
      { postId: association.diplomaticPostId },
    );

    if (!isOwner && !isRep && !isStaff) {
      throw new ForbiddenException(
        'Vous n’êtes pas autorisé à consulter les pièces justificatives de cette association.',
      );
    }

    const document = await this.prisma.associationDocument.findFirst({
      where: {
        id: documentId,
        associationId,
      },
      select: {
        id: true,
        title: true,
        type: true,
        fileKey: true,
        mimeType: true,
        fileSize: true,
      },
    });

    if (!document) {
      throw new NotFoundException('Pièce justificative introuvable.');
    }

    const buffer = await this.documentStorage.read(document.fileKey);
    return { document, buffer };
  }

  /**
   * 6c. Suppression d'une pièce justificative (brouillon ou correction demandée)
   */
  async deleteDocument(
    associationId: string,
    documentId: string,
    userId: string,
  ) {
    const association = await this.prisma.association.findUnique({
      where: { id: associationId },
      include: { memberships: { where: { userId, isActive: true } } },
    });

    if (!association) {
      throw new NotFoundException('Association introuvable.');
    }

    const isOwner = association.creatorId === userId;
    const isRep = Boolean(association.memberships[0]?.isLegalRepresentative);
    if (!isOwner && !isRep) {
      throw new ForbiddenException(
        'Seul le créateur ou représentant légal peut supprimer une pièce justificative.',
      );
    }

    if (
      association.status !== AssociationStatus.DRAFT &&
      association.status !== AssociationStatus.CORRECTION_REQUIRED
    ) {
      throw new ConflictException(
        'Les pièces justificatives ne peuvent être supprimées qu’en mode brouillon ou correction demandée.',
      );
    }

    const document = await this.prisma.associationDocument.findFirst({
      where: {
        id: documentId,
        associationId,
      },
      select: {
        id: true,
        fileKey: true,
      },
    });

    if (!document) {
      throw new NotFoundException('Pièce justificative introuvable.');
    }

    await this.prisma.associationDocument.delete({
      where: { id: document.id },
    });

    if (document.fileKey) {
      await this.documentStorage.remove(document.fileKey);
    }

    return { deleted: true, id: document.id };
  }

  /**
   * 7. Consultation exhaustive des membres d'une association (Demande Utilisateur)
   */
  async getMembers(
    associationId: string,
    userId: string,
  ) {
    const association =
      await this.prisma.association.findUnique({
        where: {
          id: associationId,
        },
  
        select: {
          id: true,
          creatorId: true,
          diplomaticPostId: true,
        },
      });
  
    if (!association) {
      throw new NotFoundException(
        'Association introuvable.',
      );
    }
  
    const [membership, isStaff] =
      await Promise.all([
        this.prisma.associationMembership.findFirst({
          where: {
            associationId,
            userId,
            isActive: true,
          },
  
          select: {
            id: true,
          },
        }),
  
        this.authorizationService.hasAllPermissions(
          userId,
          [PERMISSIONS.ASSOCIATIONS.READ],
          {
            postId: association.diplomaticPostId,
          },
        ),
      ]);
  
    const isOwner =
      association.creatorId === userId;
  
    if (!isOwner && !membership && !isStaff) {
      throw new ForbiddenException(
        'Vous n’êtes pas autorisé à consulter les membres de cette association.',
      );
    }
  
    return this.prisma.associationMembership.findMany({
      where: {
        associationId,
        isActive: true,
      },
  
      include: {
        user: {
          select: {
            id: true,
            email: true,
  
            profile: {
              select: {
                firstName: true,
                lastName: true,
                photoUrl: true,
                residenceCountry: true,
              },
            },
          },
        },
      },
  
      orderBy: [
        { isLegalRepresentative: 'desc' },
        { joinedAt: 'asc' },
      ],
      take: 200,
    });
  }

  /**
   * 8. Ajout d'un membre / responsable
   */
  async addMember(associationId: string, authorId: string, dto: AddAssociationMemberDto) {
    const association = await this.prisma.association.findUnique({
      where: { id: associationId },
      include: { memberships: { where: { userId: authorId } } },
    });

    if (!association) {
      throw new NotFoundException('Association introuvable.');
    }

    const membership = association.memberships[0];
    const isOwner = association.creatorId === authorId;
    if (!isOwner && !membership?.isLegalRepresentative) {
      throw new ForbiddenException('Seul le représentant légal peut ajouter un membre.');
    }

    const targetUser = await this.prisma.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
      select: { id: true, email: true },
    });

    if (!targetUser) {
      throw new NotFoundException(
        `Aucun compte utilisateur MINREX trouvé pour l’email : ${dto.email}. Le membre doit d’abord créer un compte.`,
      );
    }

    const existingMembership = await this.prisma.associationMembership.findUnique({
      where: {
        associationId_userId: {
          associationId,
          userId: targetUser.id,
        },
      },
    });

    if (existingMembership) {
      throw new BadRequestException('Cet utilisateur est déjà membre de l’association.');
    }

    const newMembership = await this.prisma.associationMembership.create({
      data: {
        associationId,
        userId: targetUser.id,
        role: dto.role,
        isLegalRepresentative: dto.isLegalRepresentative,
        title: dto.title,
      },
    });

    await this.notifications.emitToUser(targetUser.id, {
      type: 'ASSOCIATION_STATUS',
      priority: 'NORMAL',
      title: 'Ajout à une association',
      message: `Vous avez été ajouté au bureau de l’association "${association.name}" avec la fonction : ${dto.title ?? dto.role}.`,
      actionUrl: `/espace/associations/${associationId}`,
    });

    return newMembership;
  }

  /**
   * 9. Mise à jour d'un membre
   */
  async updateMember(
    associationId: string,
    membershipId: string,
    authorId: string,
    dto: UpdateAssociationMemberDto,
  ) {
    const association = await this.prisma.association.findUnique({
      where: { id: associationId },
      include: { memberships: { where: { userId: authorId } } },
    });

    if (!association) {
      throw new NotFoundException('Association introuvable.');
    }

    const isOwner = association.creatorId === authorId;
    const authorMem = association.memberships[0];
    if (!isOwner && !authorMem?.isLegalRepresentative) {
      throw new ForbiddenException('Non autorisé à modifier ce membre.');
    }

    const targetMembership = await this.prisma.associationMembership.findUnique({
      where: { id: membershipId },
    });

    if (!targetMembership || targetMembership.associationId !== associationId) {
      throw new NotFoundException('Adhésion introuvable.');
    }

    return this.prisma.associationMembership.update({
      where: { id: membershipId },
      data: {
        ...(dto.role ? { role: dto.role } : {}),
        ...(dto.isLegalRepresentative !== undefined
          ? { isLegalRepresentative: dto.isLegalRepresentative }
          : {}),
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
  }

  /**
   * 10. Révocation / Retrait d'un membre
   */
  async removeMember(associationId: string, membershipId: string, authorId: string) {
    const association = await this.prisma.association.findUnique({
      where: { id: associationId },
      include: { memberships: true },
    });

    if (!association) {
      throw new NotFoundException('Association introuvable.');
    }

    const authorMem = association.memberships.find((m) => m.userId === authorId);
    const isOwner = association.creatorId === authorId;
    if (!isOwner && !authorMem?.isLegalRepresentative) {
      throw new ForbiddenException('Non autorisé à révoquer ce membre.');
    }

    const targetMem = association.memberships.find((m) => m.id === membershipId);
    if (!targetMem) {
      throw new NotFoundException('Membre introuvable.');
    }

    // Protection : on ne peut pas supprimer le créateur ou le dernier représentant légal
    if (targetMem.userId === association.creatorId) {
      throw new BadRequestException('Le créateur de l’association ne peut être révoqué.');
    }

    const legalReps = association.memberships.filter((m) => m.isLegalRepresentative);
    if (targetMem.isLegalRepresentative && legalReps.length <= 1) {
      throw new BadRequestException(
        'Impossible de révoquer le seul représentant légal restant de l’association.',
      );
    }

    return this.prisma.associationMembership.delete({
      where: { id: membershipId },
    });
  }

  /**
   * 11. Annuaire public : Recherche des associations APPROVED
   */
  async getDirectory(query: QueryAssociationsDto) {
    const { q, countryId, category, diplomaticPostId, page, limit } = query;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {
      status: AssociationStatus.APPROVED,
    };

    if (countryId) where.countryId = countryId;
    if (category) where.category = category;
    if (diplomaticPostId) where.diplomaticPostId = diplomaticPostId;

    if (q) {
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { acronym: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { city: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [total, items] = await Promise.all([
      this.prisma.association.count({ where }),
      this.prisma.association.findMany({
        where,
        select: {
          id: true,
          code: true,
          name: true,
          acronym: true,
          category: true,
          description: true,
          city: true,
          email: true,
          phone: true,
          websiteUrl: true,
          logoUrl: true,
          creationDate: true,
          country: { select: { id: true, name: true, iso2Code: true } },
          diplomaticPost: { select: { id: true, name: true, city: true } },
          _count: { select: { memberships: true } },
        },
        orderBy: { name: 'asc' },
        skip,
        take: limit,
      }),
    ]);

    const translatedItems = this.dynamicTranslation
      ? await this.dynamicTranslation.translateObjects(items, ['description'], {
          scope: 'SHARED',
        })
      : items;

    const localizedItems = translatedItems.map((assoc) => ({
      ...assoc,
      country: assoc.country
        ? {
            ...assoc.country,
            name: this.i18n
              ? this.i18n.translateCountryName(
                  assoc.country.iso2Code,
                  assoc.country.name,
                )
              : assoc.country.name,
          }
        : assoc.country,
    }));

    return {
      items: localizedItems,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * 12. File d'attente consulaire des associations à instruire
   */
  async getAgentQueue(
    userId: string,
    query?: QueryAssociationsDto,
  ) {
    const scope =
      await this.authorizationService.getPostScopeForPermission(
        userId,
        PERMISSIONS.ASSOCIATIONS.READ,
      );
  
    const page = query?.page ?? 1;
    const limit = query?.limit ?? 20;
    const skip = (page - 1) * limit;
  
    const where: Record<string, unknown> = {};
  
    if (!scope.isGlobal) {
      if (query?.diplomaticPostId) {
        if (
          !scope.postIds.includes(
            query.diplomaticPostId,
          )
        ) {
          throw new ForbiddenException(
            'Vous ne pouvez pas consulter la file d’un autre poste diplomatique.',
          );
        }
  
        where.diplomaticPostId =
          query.diplomaticPostId;
      } else {
        where.diplomaticPostId = {
          in: scope.postIds,
        };
      }
    } else if (query?.diplomaticPostId) {
      where.diplomaticPostId =
        query.diplomaticPostId;
    }
  
    if (query?.status) {
      where.status = query.status;
    } else {
      where.status = {
        in: [
          AssociationStatus.SUBMITTED,
          AssociationStatus.UNDER_REVIEW,
          AssociationStatus.CORRECTION_REQUIRED,
        ],
      };
    }
  
    const [total, items] = await Promise.all([
      this.prisma.association.count({
        where,
      }),
  
      this.prisma.association.findMany({
        where,
  
        include: {
          country: {
            select: {
              name: true,
              iso2Code: true,
            },
          },
  
          creator: {
            select: {
              email: true,
              profile: {
                select: {
                  firstName: true,
                  lastName: true,
                },
              },
            },
          },
  
          _count: {
            select: {
              documents: true,
              memberships: true,
            },
          },
        },
  
        orderBy: {
          submissionDate: 'asc',
        },
  
        skip,
        take: limit,
      }),
    ]);
  
    return {
      items,
  
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * 13. Prise en charge de l'instruction par un agent consulaire (UNDER_REVIEW)
   */
  async startReview(associationId: string, agentId: string) {
    const association = await this.prisma.association.findUnique({
      where: { id: associationId },
    });

    if (!association) {
      throw new NotFoundException('Association introuvable.');
    }

    if (association.status !== AssociationStatus.SUBMITTED) {
      throw new BadRequestException('Seul un dossier soumis peut passer en cours d’examen.');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.association.update({
        where: { id: associationId },
        data: { status: AssociationStatus.UNDER_REVIEW },
      });

      await tx.associationHistory.create({
        data: {
          associationId,
          actorId: agentId,
          action: AssociationHistoryAction.REVIEW_STARTED,
          fromStatus: AssociationStatus.SUBMITTED,
          toStatus: AssociationStatus.UNDER_REVIEW,
          comment: 'Prise en charge de l’instruction par le service consulaire.',
        },
      });

      return updated;
    });
  }

  /**
   * 14. Demande de correction motivée (CORRECTION_REQUIRED)
   */
  async requestCorrection(associationId: string, agentId: string, dto: RequestCorrectionDto) {
    const association = await this.prisma.association.findUnique({
      where: { id: associationId },
      include: { creator: true },
    });

    if (!association) {
      throw new NotFoundException('Association introuvable.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.association.update({
        where: { id: associationId },
        data: {
          status: AssociationStatus.CORRECTION_REQUIRED,
        },
      });

      await tx.associationHistory.create({
        data: {
          associationId,
          actorId: agentId,
          action: AssociationHistoryAction.CORRECTION_REQUESTED,
          fromStatus: association.status,
          toStatus: AssociationStatus.CORRECTION_REQUIRED,
          comment: dto.motive,
        },
      });

      await this.notifications.emitToUser(
        association.creatorId,
        {
          type: 'ASSOCIATION_STATUS',
          title: 'Compléments requis pour votre association',
          message: `Le service consulaire a examiné le dossier de "${association.name}". Motif : ${dto.motive}`,
          priority: 'HIGH',
          actionUrl: `/espace/associations/${associationId}`,
        },
        tx,
      );

      return res;
    });

    return updated;
  }

  /**
   * 15. Approbation formelle (APPROVED)
   */
  async approveAssociation(associationId: string, validatorId: string) {
    const association = await this.prisma.association.findUnique({
      where: { id: associationId },
    });

    if (!association) {
      throw new NotFoundException('Association introuvable.');
    }

    if (
      association.status !== AssociationStatus.SUBMITTED &&
      association.status !== AssociationStatus.UNDER_REVIEW
    ) {
      throw new BadRequestException('Ce dossier n’est pas en état d’être approuvé.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.association.update({
        where: { id: associationId },
        data: {
          status: AssociationStatus.APPROVED,
          validatedAt: new Date(),
          validatedById: validatorId,
        },
      });

      await tx.associationHistory.create({
        data: {
          associationId,
          actorId: validatorId,
          action: AssociationHistoryAction.APPROVED,
          fromStatus: association.status,
          toStatus: AssociationStatus.APPROVED,
          comment: 'Approbation formelle et certification consulaire accordées.',
        },
      });

      await this.notifications.emitToUser(
        association.creatorId,
        {
          type: 'ASSOCIATION_STATUS',
          title: 'Félicitations ! Votre association est certifiée',
          message: `L’association "${association.name}" a été officiellement enregistrée et certifiée par le MINREX (N° ${association.code}). Elle figure désormais dans l’annuaire officiel.`,
          priority: 'HIGH',
          actionUrl: `/espace/associations/${associationId}`,
        },
        tx,
      );

      return res;
    });

    this.dynamicTranslation?.warmupTexts([
      association.description,
      association.objectives,
    ]);

    return updated;
  }

  /**
   * 16. Rejet définitif motivé (REJECTED)
   */
  async rejectAssociation(associationId: string, validatorId: string, dto: RejectAssociationDto) {
    const association = await this.prisma.association.findUnique({
      where: { id: associationId },
    });

    if (!association) {
      throw new NotFoundException('Association introuvable.');
    }

    if (
      association.status === AssociationStatus.APPROVED ||
      association.status === AssociationStatus.REJECTED
    ) {
      throw new ConflictException(
        'Une association déjà approuvée ou rejetée ne peut pas être rejetée.',
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.association.update({
        where: { id: associationId },
        data: {
          status: AssociationStatus.REJECTED,
          rejectionReason: dto.motive,
        },
      });

      await tx.associationHistory.create({
        data: {
          associationId,
          actorId: validatorId,
          action: AssociationHistoryAction.REJECTED,
          fromStatus: association.status,
          toStatus: AssociationStatus.REJECTED,
          comment: dto.motive,
        },
      });

      await this.notifications.emitToUser(
        association.creatorId,
        {
          type: 'ASSOCIATION_STATUS',
          title: 'Dossier d’association non retenu',
          message: `Votre demande d’enregistrement pour "${association.name}" a été rejetée. Motif : ${dto.motive}`,
          priority: 'HIGH',
          actionUrl: `/espace/associations/${associationId}`,
        },
        tx,
      );

      return res;
    });

    return updated;
  }

  /**
   * 17. Suspension administrative (SUSPENDED)
   */
  async suspendAssociation(associationId: string, validatorId: string, dto: SuspendAssociationDto) {
    const association = await this.prisma.association.findUnique({
      where: { id: associationId },
    });

    if (!association) {
      throw new NotFoundException('Association introuvable.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.association.update({
        where: { id: associationId },
        data: {
          status: AssociationStatus.SUSPENDED,
          suspensionReason: dto.motive,
        },
      });

      await tx.associationHistory.create({
        data: {
          associationId,
          actorId: validatorId,
          action: AssociationHistoryAction.SUSPENDED,
          fromStatus: association.status,
          toStatus: AssociationStatus.SUSPENDED,
          comment: dto.motive,
        },
      });

      await this.notifications.emitToUser(
        association.creatorId,
        {
          type: 'ASSOCIATION_STATUS',
          title: 'Association suspendue administrativement',
          message: `L’enregistrement de "${association.name}" a été temporairement suspendu. Motif : ${dto.motive}`,
          priority: 'HIGH',
          actionUrl: `/espace/associations/${associationId}`,
        },
        tx,
      );

      return res;
    });

    return updated;
  }
  private async assertPostPermission(
    userId: string,
    permission: string,
    postId: string,
  ): Promise<void> {
    const authorized =
      await this.authorizationService.hasAllPermissions(
        userId,
        [permission],
        { postId },
      );
  
    if (!authorized) {
      throw new ForbiddenException(
        'Vous ne disposez pas de cette permission pour le poste diplomatique concerné.',
      );
    }
  }
}
