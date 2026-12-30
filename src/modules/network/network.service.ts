import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';

import {
  extractDistrictLabel,
  resolveContinentFromIso2,
  resolveGeoFromCityAndCountry,
  resolveGeoFromPhoneNumber,
} from '../../common/utils/geo-resolver.util.js';
import type {
  GeoAlertItem,
  GeoCityBreakdown,
  GeoContinentBreakdown,
  GeoContinentCode,
  GeoCoordinatePrecision,
  GeoCountryBreakdown,
  GeoDistrictBreakdown,
  GeoMemberItem,
  GeoMemberStatusCategory,
  GeoOverviewResponse,
  GeoPostCoverageLink,
  GeoPostItem,
  GeoStateBreakdown,
} from './network-geo-overview.types.js';

import {
  PrismaService,
} from '../../infrastructure/database/prisma.service.js';
import {
  DynamicTranslationService,
} from '../../infrastructure/i18n/dynamic-translation.service.js';
import {
  I18nService,
} from '../../infrastructure/i18n/i18n.service.js';
import {
  PERMISSIONS,
} from '../identity/authorization/constants/permissions.constants.js';
import {
  RoleScope,
} from '../../generated/prisma/enums.js';

import {
  CreateCountryDto,
} from './dto/create-country.dto.js';

import {
  CreateDiplomaticPostDto,
} from './dto/create-diplomatic-post.dto.js';

import {
  CreatePostCoverageDto,
} from './dto/create-post-coverage.dto.js';

import {
  CreatePostTypeDto,
} from './dto/create-post-type.dto.js';

import {
  CreateServiceDto,
} from './dto/create-service.dto.js';

import {
  UpdateDiplomaticPostDto,
} from './dto/update-diplomatic-post.dto.js';

import {
  UpdatePostCoverageDto,
} from './dto/update-post-coverage.dto.js';

import {
  UpdateServiceDto,
} from './dto/update-service.dto.js';

@Injectable()
export class NetworkService {
  private readonly logger = new Logger(
    NetworkService.name,
  );

  private geoOverviewCache: {
    expiresAt: number;
    payload: GeoOverviewResponse;
  } | null = null;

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
  | COUNTRIES
  |--------------------------------------------------------------------------
  */

  async findCountries() {
    const items =
      await this.prisma.country.findMany({
        where: {
          isActive: true,
        },

        orderBy: {
          name: 'asc',
        },

        take: 500,

        select: {
          id: true,
          iso2Code: true,
          iso3Code: true,
          name: true,
        },
      });

    return {
      items: items.map((country) => ({
        ...country,
        name: this.i18n
          ? this.i18n.translateCountryName(country.iso2Code, country.name)
          : country.name,
      })),
    };
  }

  async createCountry(
    dto: CreateCountryDto,
  ) {
    const duplicate =
      await this.prisma.country.findFirst({
        where: {
          OR: [
            {
              iso2Code:
                dto.iso2Code,
            },

            {
              iso3Code:
                dto.iso3Code,
            },

            {
              name: {
                equals:
                  dto.name,

                mode:
                  'insensitive',
              },
            },
          ],
        },

        select: {
          id: true,
        },
      });

    if (duplicate) {
      throw new ConflictException(
        'Country already exists.',
      );
    }

    const country =
      await this.prisma.country.create({
        data: {
          iso2Code:
            dto.iso2Code,

          iso3Code:
            dto.iso3Code,

          name:
            dto.name,
        },
      });

    return {
      country,
    };
  }

  /*
  |--------------------------------------------------------------------------
  | POST TYPES
  |--------------------------------------------------------------------------
  */

  async findPostTypes() {
    const items =
      await this.prisma.postType.findMany({
        where: {
          isActive: true,
        },

        orderBy: {
          name: 'asc',
        },

        take: 100,
      });

    return {
      items: items.map((postType) => ({
        ...postType,
        name: this.i18n
          ? this.i18n.translatePostTypeName(postType.code, postType.name)
          : postType.name,
        description: this.i18n
          ? this.i18n.translatePostTypeDescription(
              postType.code,
              postType.description,
            )
          : postType.description,
      })),
    };
  }

  async createPostType(
    dto: CreatePostTypeDto,
  ) {
    const duplicate =
      await this.prisma.postType.findFirst({
        where: {
          OR: [
            {
              code:
                dto.code,
            },

            {
              name: {
                equals:
                  dto.name,

                mode:
                  'insensitive',
              },
            },
          ],
        },

        select: {
          id: true,
        },
      });

    if (duplicate) {
      throw new ConflictException(
        'Diplomatic post type already exists.',
      );
    }

    const postType =
      await this.prisma.postType.create({
        data: {
          code:
            dto.code,

          name:
            dto.name,

          description:
            dto.description ??
            null,
        },
      });

    return {
      postType,
    };
  }

  /*
  |--------------------------------------------------------------------------
  | DIPLOMATIC POSTS
  |--------------------------------------------------------------------------
  */

  async findPosts() {
    const rawItems =
      await this.prisma.diplomaticPost.findMany({
        orderBy: {
          name: 'asc',
        },

        take: 500,

        select: {
          id: true,
          code: true,
          name: true,
          status: true,
          typeId: true,
          hostCountryId: true,
          parentPostId: true,
          city: true,
          address: true,
          latitude: true,
          longitude: true,
          openedAt: true,
          closedAt: true,

          type: {
            select: {
              id: true,
              code: true,
              name: true,
            },
          },

          hostCountry: {
            select: {
              id: true,
              iso2Code: true,
              iso3Code: true,
              name: true,
            },
          },

          parentPost: {
            select: {
              id: true,
              code: true,
              name: true,
            },
          },

          services: {
            orderBy: {
              name: 'asc',
            },
            select: {
              id: true,
              postId: true,
              code: true,
              name: true,
              serviceType: true,
              description: true,
              status: true,
            },
          },

          coverages: {
            orderBy: {
              startDate: 'desc',
            },
            select: {
              id: true,
              postId: true,
              countryId: true,
              competenceNature: true,
              startDate: true,
              endDate: true,
              country: {
                select: {
                  id: true,
                  iso2Code: true,
                  iso3Code: true,
                  name: true,
                },
              },
            },
          },
        },
      });

    const items = await Promise.all(
      rawItems.map(async (item) => {
        let lat =
          item.latitude !== null
            ? Number(item.latitude)
            : null;
        let lon =
          item.longitude !== null
            ? Number(item.longitude)
            : null;

        if (lat === null || lon === null) {
          const resolved = resolveGeoFromCityAndCountry({
            city: item.city,
            iso2Code: item.hostCountry?.iso2Code,
            countryName: item.hostCountry?.name,
            fallbackText: item.name,
          });

          if (resolved) {
            lat = resolved.latitude;
            lon = resolved.longitude;

            try {
              await this.prisma.diplomaticPost.update({
                where: { id: item.id },
                data: {
                  latitude: resolved.latitude,
                  longitude: resolved.longitude,
                },
              });
            } catch (error) {
              this.logger.warn(
                `Failed to backfill coordinates for post ${item.code}: ${
                  error instanceof Error
                    ? error.message
                    : String(error)
                }`,
              );
            }
          }
        }

        return {
          ...item,
          type: item.type
            ? {
                ...item.type,
                name: this.i18n
                  ? this.i18n.translatePostTypeName(
                      item.type.code,
                      item.type.name,
                    )
                  : item.type.name,
              }
            : item.type,
          hostCountry: item.hostCountry
            ? {
                ...item.hostCountry,
                name: this.i18n
                  ? this.i18n.translateCountryName(
                      item.hostCountry.iso2Code,
                      item.hostCountry.name,
                    )
                  : item.hostCountry.name,
              }
            : item.hostCountry,
          coverages: item.coverages.map((cov) => ({
            ...cov,
            country: cov.country
              ? {
                  ...cov.country,
                  name: this.i18n
                    ? this.i18n.translateCountryName(
                        cov.country.iso2Code,
                        cov.country.name,
                      )
                    : cov.country.name,
                }
              : cov.country,
          })),
          latitude: lat,
          longitude: lon,
        };
      }),
    );

    if (this.dynamicTranslation) {
      const allServices = items.flatMap((post) => post.services);
      if (allServices.length > 0) {
        const translatedServices =
          await this.dynamicTranslation.translateObjects(
            allServices,
            ['name', 'description'],
            { scope: 'SHARED' },
          );
        const byId = new Map(translatedServices.map((svc) => [svc.id, svc]));
        for (const post of items) {
          post.services = post.services.map((svc) => byId.get(svc.id) ?? svc);
        }
      }
    }

    return {
      items,
    };
  }

  async findPost(
    postId: string,
  ) {
    const post =
      await this.prisma.diplomaticPost.findUnique({
        where: {
          id:
            postId,
        },

        select: {
          id: true,
          code: true,
          name: true,
          status: true,
          typeId: true,
          hostCountryId: true,
          parentPostId: true,
          city: true,
          address: true,
          latitude: true,
          longitude: true,
          openedAt: true,
          closedAt: true,
          createdAt: true,
          updatedAt: true,

          type: {
            select: {
              id: true,
              code: true,
              name: true,
            },
          },

          hostCountry: {
            select: {
              id: true,
              iso2Code: true,
              iso3Code: true,
              name: true,
            },
          },

          parentPost: {
            select: {
              id: true,
              code: true,
              name: true,
            },
          },

          services: {
            orderBy: {
              name: 'asc',
            },
            select: {
              id: true,
              postId: true,
              code: true,
              name: true,
              serviceType: true,
              description: true,
              status: true,
            },
          },

          coverages: {
            orderBy: {
              startDate: 'desc',
            },
            select: {
              id: true,
              postId: true,
              countryId: true,
              competenceNature: true,
              startDate: true,
              endDate: true,

              country: {
                select: {
                  id: true,
                  iso2Code: true,
                  iso3Code: true,
                  name: true,
                },
              },
            },
          },
        },
      });

    if (!post) {
      throw new NotFoundException(
        'Diplomatic post not found.',
      );
    }

    const localizedServices = this.dynamicTranslation
      ? await this.dynamicTranslation.translateObjects(
          post.services,
          ['name', 'description'],
          { scope: 'SHARED' },
        )
      : post.services;

    return {
      post: {
        ...post,
        type: post.type
          ? {
              ...post.type,
              name: this.i18n
                ? this.i18n.translatePostTypeName(
                    post.type.code,
                    post.type.name,
                  )
                : post.type.name,
            }
          : post.type,
        hostCountry: post.hostCountry
          ? {
              ...post.hostCountry,
              name: this.i18n
                ? this.i18n.translateCountryName(
                    post.hostCountry.iso2Code,
                    post.hostCountry.name,
                  )
                : post.hostCountry.name,
            }
          : post.hostCountry,
        services: localizedServices,
        coverages: post.coverages.map((cov) => ({
          ...cov,
          country: cov.country
            ? {
                ...cov.country,
                name: this.i18n
                  ? this.i18n.translateCountryName(
                      cov.country.iso2Code,
                      cov.country.name,
                    )
                  : cov.country.name,
              }
            : cov.country,
        })),
        latitude:
          post.latitude !== null
            ? Number(post.latitude)
            : null,
        longitude:
          post.longitude !== null
            ? Number(post.longitude)
            : null,
      },
    };
  }

  async createPost(
    dto:
      CreateDiplomaticPostDto,
  ) {
    await this.validatePostReferences(
      dto.typeId,
      dto.hostCountryId,
      dto.parentPostId,
    );

    const existing =
      await this.prisma.diplomaticPost.findUnique({
        where: {
          code:
            dto.code,
        },

        select: {
          id:
            true,
        },
      });

    if (existing) {
      throw new ConflictException(
        'Diplomatic post code already exists.',
      );
    }

    const coords =
      await this.resolvePostCoordinates({
        latitude: dto.latitude,
        longitude: dto.longitude,
        city: dto.city,
        hostCountryId: dto.hostCountryId,
        name: dto.name,
      });

    const post =
      await this.prisma.diplomaticPost.create({
        data: {
          code:
            dto.code,

          name:
            dto.name,

          typeId:
            dto.typeId,

          hostCountryId:
            dto.hostCountryId ??
            null,

          city:
            dto.city ??
            null,

          address:
            dto.address ??
            null,

          latitude:
            coords?.latitude ??
            null,

          longitude:
            coords?.longitude ??
            null,

          parentPostId:
            dto.parentPostId ??
            null,
        },
      });

    return {
      post: {
        ...post,
        latitude:
          post.latitude !== null
            ? Number(post.latitude)
            : null,
        longitude:
          post.longitude !== null
            ? Number(post.longitude)
            : null,
      },
    };
  }

  async updatePost(
    postId: string,
    dto:
      UpdateDiplomaticPostDto,
  ) {
    const existing =
      await this.prisma.diplomaticPost.findUnique({
        where: {
          id:
            postId,
        },
      });

    if (!existing) {
      throw new NotFoundException(
        'Diplomatic post not found.',
      );
    }

    if (
      dto.parentPostId ===
      postId
    ) {
      throw new BadRequestException(
        'A diplomatic post cannot be its own parent.',
      );
    }

    const effectiveHostCountryId =
      dto.hostCountryId !== undefined
        ? (dto.hostCountryId ?? undefined)
        : (existing.hostCountryId ?? undefined);

    const effectiveParentPostId =
      dto.parentPostId !== undefined
        ? (dto.parentPostId ?? undefined)
        : (existing.parentPostId ?? undefined);

    await this.validatePostReferences(
      dto.typeId ??
        existing.typeId,

      effectiveHostCountryId,

      effectiveParentPostId,
    );

    if (dto.parentPostId) {
      await this.assertNoHierarchyCycle(
        postId,
        dto.parentPostId,
      );
    }

    if (
      dto.code !==
      undefined
    ) {
      const duplicate =
        await this.prisma.diplomaticPost.findFirst({
          where: {
            code:
              dto.code,

            id: {
              not:
                postId,
            },
          },

          select: {
            id: true,
          },
        });

      if (duplicate) {
        throw new ConflictException(
          'Another diplomatic post already uses this code.',
        );
      }
    }

    const shouldRecomputeCoords =
      dto.latitude !== undefined ||
      dto.longitude !== undefined ||
      dto.city !== undefined ||
      dto.hostCountryId !== undefined ||
      dto.name !== undefined ||
      existing.latitude === null ||
      existing.longitude === null;

    const coords = shouldRecomputeCoords
      ? await this.resolvePostCoordinates({
          latitude: dto.latitude,
          longitude: dto.longitude,
          city: dto.city ?? existing.city,
          hostCountryId: effectiveHostCountryId,
          name: dto.name ?? existing.name,
        })
      : null;

    const post =
      await this.prisma.diplomaticPost.update({
        where: {
          id:
            postId,
        },

        data: {
          ...(dto.code !== undefined
            ? {
                code:
                  dto.code,
              }
            : {}),

          ...(dto.name !== undefined
            ? {
                name:
                  dto.name,
              }
            : {}),

          ...(dto.typeId !== undefined
            ? {
                typeId:
                  dto.typeId,
              }
            : {}),

          ...(dto.hostCountryId !== undefined
            ? {
                hostCountryId:
                  dto.hostCountryId,
              }
            : {}),

          ...(dto.city !== undefined
            ? {
                city:
                  dto.city,
              }
            : {}),

          ...(dto.address !== undefined
            ? {
                address:
                  dto.address,
              }
            : {}),

          ...(coords
            ? {
                latitude:
                  coords.latitude,
                longitude:
                  coords.longitude,
              }
            : {}),

          ...(dto.parentPostId !== undefined
            ? {
                parentPostId:
                  dto.parentPostId,
              }
            : {}),

          ...(dto.status !== undefined
            ? {
                status:
                  dto.status,
              }
            : {}),
        },
      });

    return {
      post: {
        ...post,
        latitude:
          post.latitude !== null
            ? Number(post.latitude)
            : null,
        longitude:
          post.longitude !== null
            ? Number(post.longitude)
            : null,
      },
    };
  }

  /*
  |--------------------------------------------------------------------------
  | SERVICES
  |--------------------------------------------------------------------------
  */

  async findServices(
    postId: string,
  ) {
    await this.ensurePostExists(
      postId,
    );

    const items =
      await this.prisma.service.findMany({
        where: {
          postId,
        },

        orderBy: {
          name:
            'asc',
        },

        take: 200,

        select: {
          id: true,
          postId: true,
          code: true,
          name: true,
          serviceType: true,
          description: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
      });

    const translatedItems = this.dynamicTranslation
      ? await this.dynamicTranslation.translateObjects(
          items,
          ['name', 'description'],
          { scope: 'SHARED' },
        )
      : items;

    return {
      items: translatedItems,
    };
  }

  async createService(
    postId: string,
    dto: CreateServiceDto,
  ) {
    await this.ensurePostExists(
      postId,
    );

    const duplicate =
      await this.prisma.service.findFirst({
        where: {
          postId,

          code:
            dto.code,
        },

        select: {
          id: true,
        },
      });

    if (duplicate) {
      throw new ConflictException(
        'A service with this code already exists in this diplomatic post.',
      );
    }

    const service =
      await this.prisma.service.create({
        data: {
          postId,

          code:
            dto.code,

          name:
            dto.name,

          serviceType:
            dto.serviceType ??
            null,

          description:
            dto.description ??
            null,
        },
      });

    return {
      service,
    };
  }

  async updateService(
    serviceId: string,
    dto: UpdateServiceDto,
  ) {
    const existing =
      await this.prisma.service.findUnique({
        where: {
          id:
            serviceId,
        },
      });

    if (!existing) {
      throw new NotFoundException(
        'Diplomatic service not found.',
      );
    }

    if (
      dto.code !==
      undefined
    ) {
      const duplicate =
        await this.prisma.service.findFirst({
          where: {
            postId:
              existing.postId,

            code:
              dto.code,

            id: {
              not:
                serviceId,
            },
          },

          select: {
            id: true,
          },
        });

      if (duplicate) {
        throw new ConflictException(
          'Another service in this diplomatic post already uses this code.',
        );
      }
    }

    const service =
      await this.prisma.service.update({
        where: {
          id:
            serviceId,
        },

        data: {
          ...(dto.code !== undefined
            ? {
                code:
                  dto.code,
              }
            : {}),

          ...(dto.name !== undefined
            ? {
                name:
                  dto.name,
              }
            : {}),

          ...(dto.serviceType !== undefined
            ? {
                serviceType:
                  dto.serviceType,
              }
            : {}),

          ...(dto.description !== undefined
            ? {
                description:
                  dto.description,
              }
            : {}),

          ...(dto.status !== undefined
            ? {
                status:
                  dto.status,
              }
            : {}),
        },
      });

    return {
      service,
    };
  }

  /*
  |--------------------------------------------------------------------------
  | GEOGRAPHIC COVERAGE
  |--------------------------------------------------------------------------
  */

  async findCoverages(
    postId: string,
  ) {
    await this.ensurePostExists(
      postId,
    );

    const items =
      await this.prisma.postCoverage.findMany({
        where: {
          postId,
        },

        orderBy: {
          startDate:
            'desc',
        },

        take: 500,

        select: {
          id: true,
          postId: true,
          countryId: true,
          competenceNature: true,
          startDate: true,
          endDate: true,
          createdAt: true,
          updatedAt: true,

          country: {
            select: {
              id: true,
              iso2Code: true,
              iso3Code: true,
              name: true,
            },
          },
        },
      });

    return {
      items: items.map((cov) => ({
        ...cov,
        country: cov.country
          ? {
              ...cov.country,
              name: this.i18n
                ? this.i18n.translateCountryName(
                    cov.country.iso2Code,
                    cov.country.name,
                  )
                : cov.country.name,
            }
          : cov.country,
      })),
    };
  }

  async createCoverage(
    postId: string,
    dto:
      CreatePostCoverageDto,
  ) {
    await this.ensurePostExists(
      postId,
    );

    const country =
      await this.prisma.country.findUnique({
        where: {
          id:
            dto.countryId,
        },

        select: {
          id: true,
          isActive: true,
        },
      });

    if (
      !country ||
      !country.isActive
    ) {
      throw new BadRequestException(
        'Coverage country is invalid or inactive.',
      );
    }

    const startDate =
      dto.startDate
        ? new Date(dto.startDate)
        : new Date();

    const endDate =
      dto.endDate
        ? new Date(dto.endDate)
        : null;

    if (
      endDate &&
      endDate <
        startDate
    ) {
      throw new BadRequestException(
        'Coverage end date cannot be before the start date.',
      );
    }

    const existingActiveCoverage =
      await this.prisma.postCoverage.findFirst({
        where: {
          countryId: dto.countryId,
          endDate: null,
        },
        select: {
          id: true,
          postId: true,
          post: {
            select: { name: true },
          },
        },
      });

    if (existingActiveCoverage) {
      if (existingActiveCoverage.postId === postId) {
        throw new ConflictException(
          'This diplomatic post already has an active coverage for this country.',
        );
      }
      throw new ConflictException(
        `This country is already actively covered by another diplomatic post (${existingActiveCoverage.post?.name ?? existingActiveCoverage.postId}).`,
      );
    }

    const coverage =
      await this.prisma.postCoverage.create({
        data: {
          postId,

          countryId:
            dto.countryId,

          competenceNature:
            dto.competenceNature ??
            null,

          startDate,

          endDate,
        },

        include: {
          country: true,
        },
      });

    return {
      coverage,
    };
  }

  async updateCoverage(
    coverageId: string,
    dto:
      UpdatePostCoverageDto,
  ) {
    const existing =
      await this.prisma.postCoverage.findUnique({
        where: {
          id:
            coverageId,
        },
      });

    if (!existing) {
      throw new NotFoundException(
        'Diplomatic post coverage not found.',
      );
    }

    const endDate =
      dto.endDate !==
      undefined
        ? new Date(
            dto.endDate,
          )
        : undefined;

    if (
      endDate &&
      endDate <
        existing.startDate
    ) {
      throw new BadRequestException(
        'Coverage end date cannot be before the start date.',
      );
    }

    const coverage =
      await this.prisma.postCoverage.update({
        where: {
          id:
            coverageId,
        },

        data: {
          ...(dto.competenceNature !==
          undefined
            ? {
                competenceNature:
                  dto.competenceNature,
              }
            : {}),

          ...(endDate !==
          undefined
            ? {
                endDate,
              }
            : {}),
        },

        include: {
          country: true,
        },
      });

    return {
      coverage,
    };
  }

  /*
  |--------------------------------------------------------------------------
  | VALIDATION & GEOCODING
  |--------------------------------------------------------------------------
  */

  private async resolvePostCoordinates(params: {
    latitude?: number | null | undefined;
    longitude?: number | null | undefined;
    city?: string | null | undefined;
    hostCountryId?: string | null | undefined;
    name?: string | null | undefined;
  }): Promise<{ latitude: number; longitude: number } | null> {
    if (
      typeof params.latitude === 'number' &&
      Number.isFinite(params.latitude) &&
      typeof params.longitude === 'number' &&
      Number.isFinite(params.longitude)
    ) {
      return {
        latitude: params.latitude,
        longitude: params.longitude,
      };
    }

    let iso2Code: string | null = null;
    let countryName: string | null = null;

    if (params.hostCountryId) {
      const country = await this.prisma.country.findUnique({
        where: { id: params.hostCountryId },
        select: { iso2Code: true, name: true },
      });
      iso2Code = country?.iso2Code ?? null;
      countryName = country?.name ?? null;
    }

    const resolved = resolveGeoFromCityAndCountry({
      city: params.city,
      iso2Code,
      countryName,
      fallbackText: params.name,
    });

    if (!resolved) {
      return null;
    }

    return {
      latitude: resolved.latitude,
      longitude: resolved.longitude,
    };
  }

  private async ensurePostExists(
    postId: string,
  ) {
    const post =
      await this.prisma.diplomaticPost.findUnique({
        where: {
          id:
            postId,
        },

        select: {
          id: true,
        },
      });

    if (!post) {
      throw new NotFoundException(
        'Diplomatic post not found.',
      );
    }

    return post;
  }

  private async assertNoHierarchyCycle(
    postId: string,
    candidateParentId: string,
  ): Promise<void> {
    const visited = new Set<string>([postId]);
    let currentId: string | null = candidateParentId;
    let depth = 0;

    while (currentId && depth < 50) {
      if (visited.has(currentId)) {
        throw new BadRequestException(
          'Hierarchy cycle detected: a diplomatic post cannot be attached under one of its descendants.',
        );
      }

      visited.add(currentId);

      const ancestor: { parentPostId: string | null } | null =
        await this.prisma.diplomaticPost.findUnique({
          where: { id: currentId },
          select: { parentPostId: true },
        });

      currentId = ancestor?.parentPostId ?? null;
      depth += 1;
    }
  }

  private async validatePostReferences(
    typeId: string,
    hostCountryId?: string,
    parentPostId?: string,
  ) {
    const postType =
      await this.prisma.postType.findUnique({
        where: {
          id:
            typeId,
        },

        select: {
          id: true,
          isActive: true,
        },
      });

    if (
      !postType ||
      !postType.isActive
    ) {
      throw new BadRequestException(
        'Diplomatic post type is invalid or inactive.',
      );
    }

    if (hostCountryId) {
      const country =
        await this.prisma.country.findUnique({
          where: {
            id:
              hostCountryId,
          },

          select: {
            id: true,
            isActive: true,
          },
        });

      if (
        !country ||
        !country.isActive
      ) {
        throw new BadRequestException(
          'Host country is invalid or inactive.',
        );
      }
    }

    if (parentPostId) {
      const parent =
        await this.prisma.diplomaticPost.findUnique({
          where: {
            id:
              parentPostId,
          },

          select: {
            id: true,
          },
        });

      if (!parent) {
        throw new BadRequestException(
          'Parent diplomatic post does not exist.',
        );
      }
    }
  }

  /*
  |--------------------------------------------------------------------------
  | GEOSPATIAL OVERVIEW (WORLD MAP / DIASPORA SIG)
  |--------------------------------------------------------------------------
  */

  async getGeoOverview(
    forceRefresh = false,
    viewerUserId?: string,
  ): Promise<GeoOverviewResponse> {
    const basePayload = await this.getBaseGeoOverview(forceRefresh);

    const access = await this.resolveGeoOverviewAccess(viewerUserId);
    if (access.tier === 'global') {
      return basePayload;
    }

    if (access.tier === 'post') {
      return {
        ...basePayload,
        members: basePayload.members.filter(
          (m) => m.assignedPostId !== null && access.postIds.has(m.assignedPostId),
        ),
        alerts: basePayload.alerts.filter((a) => access.postIds.has(a.assignedPostId)),
      };
    }

    // Citizens / mentors / unprivileged roles only receive aggregated stats and posts
    return {
      ...basePayload,
      members: [],
      alerts: [],
    };
  }

  private async resolveGeoOverviewAccess(
    viewerUserId?: string,
  ): Promise<
    | { tier: 'global' }
    | { tier: 'post'; postIds: Set<string> }
    | { tier: 'summary' }
  > {
    if (!viewerUserId) {
      return { tier: 'summary' };
    }

    const now = new Date();
    const assignments = await this.prisma.userRoleAssignment.findMany({
      where: {
        userId: viewerUserId,
        isActive: true,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        role: { isActive: true },
      },
      select: {
        postId: true,
        role: {
          select: {
            scope: true,
            permissions: {
              select: {
                permission: {
                  select: { code: true },
                },
              },
            },
          },
        },
      },
    });

    const piiPermissions = new Set<string>([
      PERMISSIONS.IDENTITY.USERS_READ,
      PERMISSIONS.CENSUS.RECORDS_READ,
      PERMISSIONS.ASSISTANCE.CASES_READ,
    ]);

    const postIds = new Set<string>();
    for (const a of assignments) {
      const hasPiiPerm = a.role.permissions.some((rp) =>
        piiPermissions.has(rp.permission.code),
      );
      if (!hasPiiPerm) continue;

      if (a.role.scope === RoleScope.GLOBAL) {
        return { tier: 'global' };
      }

      if (a.postId) {
        postIds.add(a.postId);
      }
    }

    if (postIds.size > 0) {
      return { tier: 'post', postIds };
    }

    return { tier: 'summary' };
  }

  private async getBaseGeoOverview(forceRefresh = false): Promise<GeoOverviewResponse> {
    const now = Date.now();
    if (!forceRefresh && this.geoOverviewCache && this.geoOverviewCache.expiresAt > now) {
      return this.geoOverviewCache.payload;
    }

    const [postsRaw, censusRaw, usersWithoutCensusRaw, urgentAlertsRaw] = await Promise.all([
      this.prisma.diplomaticPost.findMany({
        orderBy: { name: 'asc' },
        select: {
          id: true,
          code: true,
          name: true,
          status: true,
          city: true,
          address: true,
          latitude: true,
          longitude: true,
          type: {
            select: { code: true, name: true },
          },
          hostCountry: {
            select: { id: true, iso2Code: true, iso3Code: true, name: true },
          },
          coverages: {
            where: { endDate: null },
            select: {
              id: true,
              competenceNature: true,
              country: {
                select: { id: true, iso2Code: true, iso3Code: true, name: true },
              },
            },
          },
          services: {
            where: { status: 'ACTIVE' },
            select: { id: true },
          },
          _count: {
            select: {
              censusRecords: true,
              assistanceCases: true,
              associations: true,
            },
          },
        },
      }),
      this.prisma.censusRecord.findMany({
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          userId: true,
          status: true,
          firstName: true,
          lastName: true,
          residenceCity: true,
          residenceAddress: true,
          residencePostalCode: true,
          latitude: true,
          longitude: true,
          assignedPostId: true,
          talentStatus: true,
          residenceCountry: {
            select: { iso2Code: true, iso3Code: true, name: true },
          },
          user: {
            select: {
              id: true,
              status: true,
              phone: true,
              username: true,
              profile: {
                select: {
                  firstName: true,
                  lastName: true,
                  displayName: true,
                  residenceCountry: true,
                },
              },
              roleAssignments: {
                where: { isActive: true },
                select: {
                  role: { select: { code: true } },
                },
              },
            },
          },
        },
      }),
      this.prisma.user.findMany({
        where: { censusRecords: { none: {} } },
        select: {
          id: true,
          status: true,
          phone: true,
          username: true,
          profile: {
            select: {
              firstName: true,
              lastName: true,
              displayName: true,
              residenceCountry: true,
            },
          },
          postAssignments: {
            where: { status: 'ACTIVE' },
            take: 1,
            select: { postId: true },
          },
          roleAssignments: {
            where: { isActive: true },
            select: {
              role: { select: { code: true } },
            },
          },
        },
      }),
      this.prisma.assistanceCase.findMany({
        where: {
          status: { in: ['SUBMITTED', 'QUALIFIED', 'ASSIGNED', 'IN_PROGRESS'] },
          urgency: { in: ['HIGH', 'CRITICAL'] },
        },
        orderBy: { createdAt: 'desc' },
        take: 300,
        select: {
          id: true,
          reference: true,
          subject: true,
          urgency: true,
          status: true,
          city: true,
          address: true,
          createdAt: true,
          country: {
            select: { iso2Code: true, iso3Code: true, name: true },
          },
          assignedPostId: true,
          assignedPost: {
            select: { name: true, city: true, latitude: true, longitude: true },
          },
        },
      }),
    ]);

    type MutableDistrict = GeoDistrictBreakdown;
    type MutableCity = Omit<GeoCityBreakdown, 'districts'> & {
      districtsMap: Map<string, MutableDistrict>;
    };
    type MutableState = Omit<GeoStateBreakdown, 'cities'> & {
      citiesMap: Map<string, MutableCity>;
    };
    type MutableCountry = Omit<GeoCountryBreakdown, 'states' | 'cities' | 'hostPostIds' | 'coveringPostIds'> & {
      hostPostIdsSet: Set<string>;
      coveringPostIdsSet: Set<string>;
      statesMap: Map<string, MutableState>;
      citiesMap: Map<string, MutableCity>;
    };

    const countriesMap = new Map<string, MutableCountry>();

    const getOrCreateCountry = (params: {
      iso2: string;
      iso3?: string | null;
      name: string;
      latitude: number;
      longitude: number;
      continent?: GeoContinentCode;
    }): MutableCountry => {
      const code = params.iso2.trim().toUpperCase();
      const existing = countriesMap.get(code);
      if (existing) {
        if (!existing.iso3 && params.iso3) {
          existing.iso3 = params.iso3.toUpperCase();
        }
        return existing;
      }

      const translatedName = this.i18n
        ? this.i18n.translateCountryName(code, params.name)
        : params.name;

      const created: MutableCountry = {
        iso2: code,
        iso3: params.iso3 ? params.iso3.toUpperCase() : null,
        name: translatedName,
        continent: params.continent ?? resolveContinentFromIso2(code, params.latitude, params.longitude),
        latitude: params.latitude,
        longitude: params.longitude,
        coverageType: 'UNCOVERED',
        hostPostIdsSet: new Set<string>(),
        coveringPostIdsSet: new Set<string>(),
        postsCount: 0,
        membersTotal: 0,
        verifiedCount: 0,
        pendingCount: 0,
        suspendedCount: 0,
        mentorsCount: 0,
        alertsCount: 0,
        statesMap: new Map<string, MutableState>(),
        citiesMap: new Map<string, MutableCity>(),
      };
      countriesMap.set(code, created);
      return created;
    };

    const getOrCreateCity = (
      country: MutableCountry,
      cityName: string,
      stateName: string | null,
      lat: number | null,
      lon: number | null,
    ): MutableCity => {
      const cleanName = cityName.trim();
      const key = cleanName.toLowerCase();
      const existing = country.citiesMap.get(key);
      if (existing) {
        if (!existing.stateName && stateName) existing.stateName = stateName;
        if (existing.latitude === null && lat !== null) existing.latitude = lat;
        if (existing.longitude === null && lon !== null) existing.longitude = lon;
        return existing;
      }

      const created: MutableCity = {
        name: cleanName,
        stateName,
        countryIso2: country.iso2,
        latitude: lat,
        longitude: lon,
        postsCount: 0,
        membersTotal: 0,
        verifiedCount: 0,
        pendingCount: 0,
        suspendedCount: 0,
        mentorsCount: 0,
        alertsCount: 0,
        districtsMap: new Map<string, MutableDistrict>(),
      };
      country.citiesMap.set(key, created);
      return created;
    };

    const getOrCreateState = (
      country: MutableCountry,
      stateName: string,
      stateCode: string | null,
      lat: number | null,
      lon: number | null,
    ): MutableState => {
      const cleanName = stateName.trim();
      const key = cleanName.toLowerCase();
      const existing = country.statesMap.get(key);
      if (existing) {
        if (existing.latitude === null && lat !== null) existing.latitude = lat;
        if (existing.longitude === null && lon !== null) existing.longitude = lon;
        return existing;
      }
      const created: MutableState = {
        name: cleanName,
        code: stateCode,
        countryIso2: country.iso2,
        latitude: lat,
        longitude: lon,
        postsCount: 0,
        membersTotal: 0,
        verifiedCount: 0,
        pendingCount: 0,
        suspendedCount: 0,
        mentorsCount: 0,
        alertsCount: 0,
        citiesMap: new Map<string, MutableCity>(),
      };
      country.statesMap.set(key, created);
      return created;
    };

    const getOrCreateDistrict = (
      city: MutableCity,
      districtName: string,
      lat: number | null,
      lon: number | null,
    ): MutableDistrict => {
      const cleanName = districtName.trim();
      const key = cleanName.toLowerCase();
      const existing = city.districtsMap.get(key);
      if (existing) {
        return existing;
      }
      const created: MutableDistrict = {
        name: cleanName,
        postsCount: 0,
        membersTotal: 0,
        verifiedCount: 0,
        pendingCount: 0,
        suspendedCount: 0,
        mentorsCount: 0,
        latitude: lat,
        longitude: lon,
      };
      city.districtsMap.set(key, created);
      return created;
    };

    // ── 1. Postes diplomatiques & couvertures territoriales ──
    const posts: GeoPostItem[] = [];
    const postById = new Map<string, GeoPostItem>();

    for (const p of postsRaw) {
      const geoFallback = resolveGeoFromCityAndCountry({
        city: p.city,
        iso2Code: p.hostCountry?.iso2Code,
        countryName: p.hostCountry?.name,
        fallbackText: p.name,
      });

      const directLat = p.latitude !== null ? Number(p.latitude) : NaN;
      const directLon = p.longitude !== null ? Number(p.longitude) : NaN;
      const latitude = Number.isFinite(directLat) ? directLat : geoFallback?.latitude;
      const longitude = Number.isFinite(directLon) ? directLon : geoFallback?.longitude;

      if (latitude === undefined || longitude === undefined) {
        continue;
      }

      const hostIso2 = (p.hostCountry?.iso2Code ?? geoFallback?.iso2Code ?? '').toUpperCase() || null;
      const hostNameRaw = p.hostCountry?.name ?? geoFallback?.country ?? 'International';
      const hostCountryName =
        hostIso2 && this.i18n
          ? this.i18n.translateCountryName(hostIso2, hostNameRaw)
          : hostNameRaw;
      const continent = resolveContinentFromIso2(hostIso2, latitude, longitude);
      const cityLabel = p.city?.trim() || geoFallback?.city || null;
      const stateName = geoFallback?.stateName ?? null;
      const stateCode = geoFallback?.stateCode ?? null;
      const districtLabel = extractDistrictLabel({
        address: p.address,
        city: cityLabel,
      });

      const coverageLinks: GeoPostCoverageLink[] = [];
      for (const cov of p.coverages) {
        const covIso2 = cov.country.iso2Code.toUpperCase();
        const covGeo = resolveGeoFromCityAndCountry({
          iso2Code: covIso2,
          countryName: cov.country.name,
        });
        const covLat = covGeo?.latitude ?? latitude;
        const covLon = covGeo?.longitude ?? longitude;
        const covCountryName = this.i18n
          ? this.i18n.translateCountryName(covIso2, cov.country.name)
          : cov.country.name;

        coverageLinks.push({
          countryIso2: covIso2,
          countryIso3: cov.country.iso3Code?.toUpperCase() ?? null,
          countryName: covCountryName,
          competenceNature: cov.competenceNature ?? null,
          latitude: covLat,
          longitude: covLon,
        });

        const covCountryEntry = getOrCreateCountry({
          iso2: covIso2,
          iso3: cov.country.iso3Code,
          name: covCountryName,
          latitude: covLat,
          longitude: covLon,
          continent: covGeo?.continent,
        });
        covCountryEntry.coveringPostIdsSet.add(p.id);
        if (covCountryEntry.coverageType === 'UNCOVERED') {
          covCountryEntry.coverageType = 'COVERED';
        }
      }

      const postItem: GeoPostItem = {
        id: p.id,
        code: p.code,
        name: p.name,
        typeCode: p.type.code,
        typeName: p.type.name,
        status: p.status,
        hostCountryIso2: hostIso2,
        hostCountryName,
        continent,
        stateName,
        city: cityLabel,
        address: p.address ?? null,
        district: districtLabel,
        latitude,
        longitude,
        servicesCount: p.services.length,
        censusCount: p._count.censusRecords,
        assistanceCount: p._count.assistanceCases,
        associationsCount: p._count.associations,
        coverages: coverageLinks,
      };

      posts.push(postItem);
      postById.set(p.id, postItem);

      if (hostIso2) {
        const hostCountryGeo = resolveGeoFromCityAndCountry({
          iso2Code: hostIso2,
          countryName: hostCountryName,
        });
        const countryEntry = getOrCreateCountry({
          iso2: hostIso2,
          iso3: p.hostCountry?.iso3Code ?? null,
          name: hostCountryName,
          latitude: hostCountryGeo?.latitude ?? latitude,
          longitude: hostCountryGeo?.longitude ?? longitude,
          continent,
        });
        countryEntry.coverageType = 'HOST';
        countryEntry.hostPostIdsSet.add(p.id);
        countryEntry.coveringPostIdsSet.add(p.id);
        countryEntry.postsCount += 1;

        if (cityLabel) {
          const cityEntry = getOrCreateCity(countryEntry, cityLabel, stateName, latitude, longitude);
          cityEntry.postsCount += 1;

          if (districtLabel) {
            const distEntry = getOrCreateDistrict(cityEntry, districtLabel, latitude, longitude);
            distEntry.postsCount += 1;
          }

          const stateBucketName = stateName || 'Autres régions / Villes';
          const stateEntry = getOrCreateState(
            countryEntry,
            stateBucketName,
            stateCode,
            latitude,
            longitude,
          );
          stateEntry.postsCount += 1;
          stateEntry.citiesMap.set(cityLabel.toLowerCase(), cityEntry);
        }
      }
    }

    // ── 2. Membres de la diaspora (Recensements + Comptes inscrits sans recensement) ──
    const members: GeoMemberItem[] = [];
    const seenUserIds = new Set<string>();

    const recordMember = (item: GeoMemberItem, stateCode: string | null) => {
      members.push(item);

      const countryGeo = resolveGeoFromCityAndCountry({
        iso2Code: item.countryIso2,
        countryName: item.countryName,
      });

      const countryEntry = getOrCreateCountry({
        iso2: item.countryIso2,
        name: item.countryName,
        latitude: countryGeo?.latitude ?? item.latitude,
        longitude: countryGeo?.longitude ?? item.longitude,
        continent: item.continent,
      });

      countryEntry.membersTotal += 1;
      if (item.statusCategory === 'verified') countryEntry.verifiedCount += 1;
      else if (item.statusCategory === 'pending') countryEntry.pendingCount += 1;
      else countryEntry.suspendedCount += 1;
      if (item.isMentor) countryEntry.mentorsCount += 1;

      if (item.city) {
        const cityEntry = getOrCreateCity(
          countryEntry,
          item.city,
          item.stateName,
          item.latitude,
          item.longitude,
        );
        cityEntry.membersTotal += 1;
        if (item.statusCategory === 'verified') cityEntry.verifiedCount += 1;
        else if (item.statusCategory === 'pending') cityEntry.pendingCount += 1;
        else cityEntry.suspendedCount += 1;
        if (item.isMentor) cityEntry.mentorsCount += 1;

        if (item.district) {
          const distEntry = getOrCreateDistrict(
            cityEntry,
            item.district,
            item.latitude,
            item.longitude,
          );
          distEntry.membersTotal += 1;
          if (item.statusCategory === 'verified') distEntry.verifiedCount += 1;
          else if (item.statusCategory === 'pending') distEntry.pendingCount += 1;
          else distEntry.suspendedCount += 1;
          if (item.isMentor) distEntry.mentorsCount += 1;
        }

        const stateBucketName = item.stateName || 'Autres régions / Villes';
        const stateEntry = getOrCreateState(
          countryEntry,
          stateBucketName,
          stateCode,
          item.latitude,
          item.longitude,
        );
        stateEntry.membersTotal += 1;
        if (item.statusCategory === 'verified') stateEntry.verifiedCount += 1;
        else if (item.statusCategory === 'pending') stateEntry.pendingCount += 1;
        else stateEntry.suspendedCount += 1;
        if (item.isMentor) stateEntry.mentorsCount += 1;
        stateEntry.citiesMap.set(item.city.toLowerCase(), cityEntry);
      }
    };

    for (const rec of censusRaw) {
      if (seenUserIds.has(rec.userId)) continue;
      seenUserIds.add(rec.userId);

      const resolvedGeo =
        resolveGeoFromCityAndCountry({
          city: rec.residenceCity,
          iso2Code: rec.residenceCountry?.iso2Code,
          countryName: rec.residenceCountry?.name ?? rec.user.profile?.residenceCountry,
        }) ?? resolveGeoFromPhoneNumber(rec.user.phone);

      const assignedPost = rec.assignedPostId ? postById.get(rec.assignedPostId) : undefined;
      const directLat = rec.latitude !== null ? Number(rec.latitude) : NaN;
      const directLon = rec.longitude !== null ? Number(rec.longitude) : NaN;

      const hasDirectGps = Number.isFinite(directLat) && Number.isFinite(directLon);
      const latitude = hasDirectGps
        ? directLat
        : (resolvedGeo?.latitude ?? assignedPost?.latitude);
      const longitude = hasDirectGps
        ? directLon
        : (resolvedGeo?.longitude ?? assignedPost?.longitude);

      const countryIso2 =
        rec.residenceCountry?.iso2Code?.toUpperCase() ??
        resolvedGeo?.iso2Code ??
        assignedPost?.hostCountryIso2;

      if (latitude === undefined || longitude === undefined || !countryIso2) {
        continue;
      }

      const rawCountryName =
        rec.residenceCountry?.name ??
        resolvedGeo?.country ??
        assignedPost?.hostCountryName ??
        countryIso2;
      const countryName = this.i18n
        ? this.i18n.translateCountryName(countryIso2, rawCountryName)
        : rawCountryName;
      const cityLabel = rec.residenceCity?.trim() || resolvedGeo?.city || null;
      const districtLabel = extractDistrictLabel({
        postalCode: rec.residencePostalCode,
        address: rec.residenceAddress,
        city: cityLabel,
      });

      const precision: GeoCoordinatePrecision = hasDirectGps
        ? 'gps'
        : districtLabel
          ? 'district'
          : cityLabel
            ? 'city'
            : 'country';

      let statusCategory: GeoMemberStatusCategory;
      let statusLabel: string;
      if (
        rec.user.status === 'SUSPENDED' ||
        rec.user.status === 'DISABLED' ||
        rec.status === 'REJECTED'
      ) {
        statusCategory = 'suspended';
        statusLabel = rec.status === 'REJECTED' ? 'Dossier rejeté' : 'Suspendu';
      } else if (
        rec.status === 'VERIFIED' ||
        (rec.user.status === 'ACTIVE' && rec.status !== 'CORRECTION_REQUIRED')
      ) {
        statusCategory = 'verified';
        statusLabel = rec.status === 'VERIFIED' ? 'Recensé vérifié' : 'Compte validé';
      } else {
        statusCategory = 'pending';
        statusLabel =
          rec.status === 'CORRECTION_REQUIRED' ? 'Correction requise' : 'En attente de validation';
      }

      const isMentor =
        rec.talentStatus === 'APPROVED' ||
        rec.user.roleAssignments.some((ra) => ra.role.code === 'MENTOR_EXPERT');

      const displayName =
        [rec.firstName ?? rec.user.profile?.firstName, rec.lastName ?? rec.user.profile?.lastName]
          .filter(Boolean)
          .join(' ') ||
        rec.user.profile?.displayName ||
        rec.user.username;

      recordMember(
        {
          id: `census-${rec.id}`,
          displayName,
          statusCategory,
          statusLabel,
          source: 'census',
          isMentor,
          countryIso2,
          countryName,
          continent: resolveContinentFromIso2(countryIso2, latitude, longitude),
          stateName: resolvedGeo?.stateName ?? null,
          city: cityLabel,
          district: districtLabel,
          postalCode: rec.residencePostalCode?.trim() || null,
          assignedPostId: rec.assignedPostId ?? null,
          latitude,
          longitude,
          precision,
        },
        resolvedGeo?.stateCode ?? null,
      );
    }

    for (const u of usersWithoutCensusRaw) {
      if (seenUserIds.has(u.id)) continue;
      seenUserIds.add(u.id);

      const postAssignmentId = u.postAssignments[0]?.postId ?? null;
      const assignedPost = postAssignmentId ? postById.get(postAssignmentId) : undefined;

      const resolvedGeo =
        resolveGeoFromCityAndCountry({
          countryName: u.profile?.residenceCountry,
        }) ?? resolveGeoFromPhoneNumber(u.phone);

      const latitude = resolvedGeo?.latitude ?? assignedPost?.latitude;
      const longitude = resolvedGeo?.longitude ?? assignedPost?.longitude;
      const countryIso2 = resolvedGeo?.iso2Code ?? assignedPost?.hostCountryIso2;

      if (latitude === undefined || longitude === undefined || !countryIso2) {
        continue;
      }

      const rawCountryName =
        resolvedGeo?.country ?? assignedPost?.hostCountryName ?? countryIso2;
      const countryName = this.i18n
        ? this.i18n.translateCountryName(countryIso2, rawCountryName)
        : rawCountryName;

      const statusCategory: GeoMemberStatusCategory =
        u.status === 'ACTIVE'
          ? 'verified'
          : u.status === 'PENDING_VERIFICATION'
            ? 'pending'
            : 'suspended';
      const statusLabel =
        u.status === 'ACTIVE'
          ? 'Compte validé'
          : u.status === 'PENDING_VERIFICATION'
            ? 'En attente KYC'
            : 'Suspendu / Désactivé';

      const isMentor = u.roleAssignments.some((ra) => ra.role.code === 'MENTOR_EXPERT');
      const displayName =
        [u.profile?.firstName, u.profile?.lastName].filter(Boolean).join(' ') ||
        u.profile?.displayName ||
        u.username;

      recordMember(
        {
          id: `user-${u.id}`,
          displayName,
          statusCategory,
          statusLabel,
          source: 'user',
          isMentor,
          countryIso2,
          countryName,
          continent: resolveContinentFromIso2(countryIso2, latitude, longitude),
          stateName: resolvedGeo?.stateName ?? assignedPost?.stateName ?? null,
          city: resolvedGeo?.city ?? assignedPost?.city ?? null,
          district: null,
          postalCode: null,
          assignedPostId: postAssignmentId,
          latitude,
          longitude,
          precision: assignedPost?.city ? 'city' : 'country',
        },
        resolvedGeo?.stateCode ?? null,
      );
    }

    // ── 3. Alertes d'assistance consulaire urgentes actives (HIGH / CRITICAL) ──
    const alerts: GeoAlertItem[] = [];

    for (const c of urgentAlertsRaw) {
      const iso2 = c.country.iso2Code.toUpperCase();
      const geo = resolveGeoFromCityAndCountry({
        city: c.city,
        iso2Code: iso2,
        countryName: c.country.name,
      });
      const postLat =
        c.assignedPost.latitude !== null ? Number(c.assignedPost.latitude) : NaN;
      const postLon =
        c.assignedPost.longitude !== null ? Number(c.assignedPost.longitude) : NaN;

      const latitude = geo?.latitude ?? (Number.isFinite(postLat) ? postLat : undefined);
      const longitude = geo?.longitude ?? (Number.isFinite(postLon) ? postLon : undefined);

      if (latitude === undefined || longitude === undefined) {
        continue;
      }

      const countryName = this.i18n
        ? this.i18n.translateCountryName(iso2, c.country.name)
        : c.country.name;
      const continent = resolveContinentFromIso2(iso2, latitude, longitude);
      const cityLabel = c.city?.trim() || c.assignedPost.city || null;

      alerts.push({
        id: c.id,
        reference: c.reference,
        subject: c.subject,
        urgency: c.urgency === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
        status: c.status,
        countryIso2: iso2,
        countryName,
        continent,
        city: cityLabel,
        assignedPostId: c.assignedPostId,
        assignedPostName: c.assignedPost.name,
        latitude,
        longitude,
        createdAt: c.createdAt.toISOString(),
      });

      const countryEntry = getOrCreateCountry({
        iso2,
        iso3: c.country.iso3Code,
        name: countryName,
        latitude: geo?.latitude ?? latitude,
        longitude: geo?.longitude ?? longitude,
        continent,
      });
      countryEntry.alertsCount += 1;

      if (cityLabel) {
        const cityEntry = getOrCreateCity(
          countryEntry,
          cityLabel,
          geo?.stateName ?? null,
          latitude,
          longitude,
        );
        cityEntry.alertsCount += 1;
        const stateEntry = getOrCreateState(
          countryEntry,
          geo?.stateName || 'Autres régions / Villes',
          geo?.stateCode ?? null,
          latitude,
          longitude,
        );
        stateEntry.alertsCount += 1;
        stateEntry.citiesMap.set(cityLabel.toLowerCase(), cityEntry);
      }
    }

    // ── 4. Sérialisation hiérarchique triée (Continents -> Pays -> États -> Villes -> Quartiers) ──
    const countries: GeoCountryBreakdown[] = Array.from(countriesMap.values())
      .map((c) => {
        const toCityDto = (city: MutableCity): GeoCityBreakdown => ({
          name: city.name,
          stateName: city.stateName,
          countryIso2: city.countryIso2,
          latitude: city.latitude,
          longitude: city.longitude,
          postsCount: city.postsCount,
          membersTotal: city.membersTotal,
          verifiedCount: city.verifiedCount,
          pendingCount: city.pendingCount,
          suspendedCount: city.suspendedCount,
          mentorsCount: city.mentorsCount,
          alertsCount: city.alertsCount,
          districts: Array.from(city.districtsMap.values()).sort(
            (a, b) => b.membersTotal + b.postsCount - (a.membersTotal + a.postsCount),
          ),
        });

        const cities = Array.from(c.citiesMap.values())
          .map(toCityDto)
          .sort((a, b) => b.membersTotal + b.postsCount * 3 - (a.membersTotal + a.postsCount * 3));

        const states: GeoStateBreakdown[] = Array.from(c.statesMap.values())
          .map((s) => ({
            name: s.name,
            code: s.code,
            countryIso2: s.countryIso2,
            latitude: s.latitude,
            longitude: s.longitude,
            postsCount: s.postsCount,
            membersTotal: s.membersTotal,
            verifiedCount: s.verifiedCount,
            pendingCount: s.pendingCount,
            suspendedCount: s.suspendedCount,
            mentorsCount: s.mentorsCount,
            alertsCount: s.alertsCount,
            cities: Array.from(s.citiesMap.values())
              .map(toCityDto)
              .sort(
                (a, b) => b.membersTotal + b.postsCount * 3 - (a.membersTotal + a.postsCount * 3),
              ),
          }))
          .sort((a, b) => b.membersTotal + b.postsCount * 3 - (a.membersTotal + a.postsCount * 3));

        return {
          iso2: c.iso2,
          iso3: c.iso3,
          name: c.name,
          continent: c.continent,
          latitude: c.latitude,
          longitude: c.longitude,
          coverageType: c.coverageType,
          hostPostIds: Array.from(c.hostPostIdsSet),
          coveringPostIds: Array.from(c.coveringPostIdsSet),
          postsCount: c.postsCount,
          membersTotal: c.membersTotal,
          verifiedCount: c.verifiedCount,
          pendingCount: c.pendingCount,
          suspendedCount: c.suspendedCount,
          mentorsCount: c.mentorsCount,
          alertsCount: c.alertsCount,
          states,
          cities,
        };
      })
      .sort((a, b) => b.postsCount * 5 + b.membersTotal - (a.postsCount * 5 + a.membersTotal));

    const CONTINENT_META: Record<
      GeoContinentCode,
      { label: string; center: [number, number]; zoom: number }
    > = {
      Africa: { label: 'Afrique', center: [18, 4], zoom: 2.7 },
      Europe: { label: 'Europe', center: [10, 50], zoom: 3.3 },
      Americas: { label: 'Amériques', center: [-78, 18], zoom: 2.2 },
      Asia: { label: 'Asie & Moyen-Orient', center: [78, 28], zoom: 2.5 },
      Oceania: { label: 'Océanie', center: [135, -24], zoom: 3.1 },
    };

    const continents: GeoContinentBreakdown[] = (
      ['Africa', 'Europe', 'Americas', 'Asia', 'Oceania'] as GeoContinentCode[]
    ).map((code) => {
      const meta = CONTINENT_META[code];
      const continentCountries = countries.filter((c) => c.continent === code);
      return {
        code,
        label: meta.label,
        postsCount: continentCountries.reduce((acc, c) => acc + c.postsCount, 0),
        countriesWithPresence: continentCountries.filter(
          (c) => c.postsCount > 0 || c.membersTotal > 0,
        ).length,
        countriesCovered: continentCountries.filter((c) => c.coverageType !== 'UNCOVERED').length,
        membersTotal: continentCountries.reduce((acc, c) => acc + c.membersTotal, 0),
        verifiedCount: continentCountries.reduce((acc, c) => acc + c.verifiedCount, 0),
        pendingCount: continentCountries.reduce((acc, c) => acc + c.pendingCount, 0),
        suspendedCount: continentCountries.reduce((acc, c) => acc + c.suspendedCount, 0),
        mentorsCount: continentCountries.reduce((acc, c) => acc + c.mentorsCount, 0),
        alertsCount: continentCountries.reduce((acc, c) => acc + c.alertsCount, 0),
        center: meta.center,
        zoom: meta.zoom,
      };
    });

    const totalCities = countries.reduce((acc, c) => acc + c.cities.length, 0);
    const totalDistricts = countries.reduce(
      (acc, c) => acc + c.cities.reduce((cityAcc, city) => cityAcc + city.districts.length, 0),
      0,
    );

    const payload: GeoOverviewResponse = {
      generatedAt: new Date().toISOString(),
      summary: {
        totalPosts: posts.length,
        activePosts: posts.filter((p) => p.status === 'ACTIVE').length,
        hostCountriesCount: countries.filter((c) => c.coverageType === 'HOST').length,
        coveredCountriesCount: countries.filter((c) => c.coverageType !== 'UNCOVERED').length,
        totalMembers: members.length,
        verifiedMembers: members.filter((m) => m.statusCategory === 'verified').length,
        pendingMembers: members.filter((m) => m.statusCategory === 'pending').length,
        suspendedMembers: members.filter((m) => m.statusCategory === 'suspended').length,
        mentorsCount: members.filter((m) => m.isMentor).length,
        activeAlertsCount: alerts.length,
        countriesWithDiaspora: countries.filter((c) => c.membersTotal > 0).length,
        citiesCount: totalCities,
        districtsCount: totalDistricts,
      },
      continents,
      countries,
      posts,
      members,
      alerts,
    };

    this.geoOverviewCache = {
      expiresAt: now + 45_000,
      payload,
    };

    return payload;
  }
}
