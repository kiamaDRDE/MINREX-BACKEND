import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { Test, type TestingModule } from '@nestjs/testing';
import * as argon2 from 'argon2';
import cookieParser from 'cookie-parser';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types';

import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter.js';
import { ResponseInterceptor } from '../src/common/interceptors/response.interceptor.js';
import { envValidationSchema } from '../src/config/env.validation.js';
import {
  NotificationType,
  UserStatus,
} from '../src/generated/prisma/enums.js';
import { RedisModule } from '../src/infrastructure/cache/redis.module.js';
import { DatabaseModule } from '../src/infrastructure/database/database.module.js';
import { PrismaService } from '../src/infrastructure/database/prisma.service.js';
import { HealthModule } from '../src/infrastructure/health/health.module.js';
import { I18nModule } from '../src/infrastructure/i18n/i18n.module.js';
import { MailModule } from '../src/infrastructure/mail/mail.module.js';
import { MailService } from '../src/infrastructure/mail/mail.service.js';
import { setupBilingualSwagger } from '../src/infrastructure/swagger/swagger-i18n.js';
import { AssociationsModule } from '../src/modules/associations/associations.module.js';
import { ChatbotModule } from '../src/modules/chatbot/chatbot.module.js';
import { SYSTEM_ROLE_CODES } from '../src/modules/identity/authorization/constants/system-roles.constants.js';
import { IdentityModule } from '../src/modules/identity/identity.module.js';
import { NetworkModule } from '../src/modules/network/network.module.js';
import { NotificationModule } from '../src/modules/notifications/notification.module.js';
import { PublicationsModule } from '../src/modules/publications/publications.module.js';

interface TestUserFixture {
  id: string;
  email: string;
  username: string;
  password: string;
  accessToken: string;
}

describe('I18n, Bilingual Swagger (EN/FR) & Self-Service Profile/Password (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const createdUserIds: string[] = [];
  let citizenUser: TestUserFixture;
  let consularAgentUser: TestUserFixture;

  async function createAndLoginUser(params: {
    prefix: string;
    roleCode: string;
    postId?: string;
    preferredLanguage?: string;
  }): Promise<TestUserFixture> {
    const suffix = randomUUID().slice(0, 8);
    const email = `e2e.${params.prefix}.${suffix}@minrex-test.local`;
    const username = `e2e_${params.prefix}_${suffix}`;
    const phone = `+336${Math.floor(10000000 + Math.random() * 89999999)}`;
    const password = 'InitPassword123!';
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });

    const role = await prisma.role.findUniqueOrThrow({
      where: { code: params.roleCode },
      select: { id: true },
    });

    const user = await prisma.user.create({
      data: {
        email,
        username,
        phone,
        passwordHash,
        status: UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
        profile: {
          create: {
            firstName: 'Test',
            lastName: params.prefix.toUpperCase(),
            residenceCountry: 'France',
            preferredLanguage: params.preferredLanguage ?? 'fr',
          },
        },
        roleAssignments: {
          create: {
            roleId: role.id,
            postId: params.postId ?? null,
            isActive: true,
          },
        },
      },
      select: { id: true },
    });

    createdUserIds.push(user.id);

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: email, password })
      .expect(200);

    const accessToken = loginRes.body?.data?.accessToken as string;
    expect(accessToken).toBeTruthy();

    return {
      id: user.id,
      email,
      username,
      password,
      accessToken,
    };
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          validationSchema: envValidationSchema,
        }),
        I18nModule,
        DatabaseModule,
        RedisModule,
        HealthModule,
        MailModule,
        IdentityModule,
        NetworkModule,
        NotificationModule,
        AssociationsModule,
        PublicationsModule,
        ChatbotModule,
      ],
      providers: [
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
        { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
      ],
    })
      .overrideProvider(MailService)
      .useValue({
        sendMail: async () => undefined,
        enqueueVerificationEmail: () => undefined,
        sendOtpEmail: async () => undefined,
        sendGenericNotificationEmail: async () => undefined,
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    setupBilingualSwagger(app, 'api');
    await app.init();

    prisma = app.get(PrismaService);

    const samplePost = await prisma.diplomaticPost.findFirstOrThrow({
      select: { id: true },
    });

    citizenUser = await createAndLoginUser({
      prefix: 'cit',
      roleCode: SYSTEM_ROLE_CODES.DIASPORA_MEMBER,
      preferredLanguage: 'fr',
    });

    consularAgentUser = await createAndLoginUser({
      prefix: 'agt',
      roleCode: SYSTEM_ROLE_CODES.CONSULAR_AGENT,
      postId: samplePost.id,
      preferredLanguage: 'fr',
    });
  }, 30000);

  afterAll(async () => {
    if (prisma && createdUserIds.length > 0) {
      await prisma.notification.deleteMany({
        where: { recipientId: { in: createdUserIds } },
      });
      await prisma.authSession.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.userRoleAssignment.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.userProfile.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }

    if (app) {
      await app.close();
    }
  });

  it('GET /api/v1/i18n/languages publicly returns enabled locales (fr default, en)', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/i18n/languages')
      .expect(200);

    expect(res.body.data.defaultLocale).toBe('fr');
    const codes = (res.body.data.locales as Array<{ code: string }>).map(
      (l) => l.code,
    );
    expect(codes).toEqual(expect.arrayContaining(['fr', 'en']));
  });

  it('exposes strictly EN and FR OpenAPI JSON docs with harmonized English tags and FR translations', async () => {
    const enRes = await request(app.getHttpServer())
      .get('/api/docs-json/en')
      .expect(200);

    expect(enRes.body.info.title).toBe('MINREX API');

    const enPaths = enRes.body.paths as Record<
      string,
      Record<string, { tags?: string[]; summary?: string }>
    >;

    // Associations, Publications & Chatbot must be consistently in English
    expect(enPaths['/api/v1/associations']?.post?.tags).toEqual([
      'Associations',
    ]);
    expect(enPaths['/api/v1/associations']?.post?.summary).toContain(
      'Create a new diaspora association draft',
    );
    expect(enPaths['/api/v1/associations/agent/queue']?.get?.tags).toEqual([
      'Associations - Agent Processing',
    ]);
    expect(enPaths['/api/v1/publications/feed']?.get?.tags).toEqual([
      'Publications',
    ]);
    expect(enPaths['/api/v1/publications/agent/queue/level1']?.get?.tags).toEqual([
      'Publications - Agent & Moderation',
    ]);
    expect(enPaths['/api/v1/chatbot/member/message']?.post?.tags).toEqual([
      'Chatbot',
    ]);
    expect(enPaths['/api/v1/chatbot/member/message']?.post?.summary).toBe(
      'Ask a question to the MINREX virtual assistant',
    );

    // Ensure no legacy French tags remain in EN spec
    const allEnTags = new Set<string>();
    for (const methods of Object.values(enPaths)) {
      for (const op of Object.values(methods)) {
        for (const tag of op?.tags ?? []) {
          allEnTags.add(tag);
        }
      }
    }
    expect(
      Array.from(allEnTags).some((t) =>
        /Communautés|Actualités|Souverain|Citoyen/i.test(t),
      ),
    ).toBe(false);

    // French Swagger JSON document must be localized
    const frRes = await request(app.getHttpServer())
      .get('/api/docs-json/fr')
      .expect(200);

    expect(frRes.body.info.title).toBe('API MINREX');
    expect(frRes.body.paths['/api/v1/associations']?.post?.tags).toEqual([
      'Associations de la diaspora',
    ]);
    expect(frRes.body.paths['/api/v1/chatbot/member/message']?.post?.tags).toEqual(
      ['Assistant virtuel MINREX (Chatbot)'],
    );
    expect(frRes.body.paths['/api/v1/auth/me/profile']?.patch?.summary).toBe(
      'Mettre à jour le profil et la langue préférée de l’utilisateur connecté',
    );

    // Swagger UI strictly limits to EN & FR
    await request(app.getHttpServer()).get('/api/docs-json/de').expect(404);
  });

  it('allows non-admin users (citizen & consular agent) to update their own profile & language', async () => {
    // Unauthenticated rejected
    await request(app.getHttpServer())
      .patch('/api/v1/auth/me/profile')
      .send({ preferredLanguage: 'en' })
      .expect(401);

    // Unsupported locale rejected
    await request(app.getHttpServer())
      .patch('/api/v1/auth/me/profile')
      .set('Authorization', `Bearer ${citizenUser.accessToken}`)
      .send({ preferredLanguage: 'xx' })
      .expect(400);

    // Citizen updates profile + switches language using uppercase 'EN' (normalized to 'en')
    const citizenUpdate = await request(app.getHttpServer())
      .patch('/api/v1/auth/me/profile')
      .set('Authorization', `Bearer ${citizenUser.accessToken}`)
      .send({
        firstName: 'Jean-Paul',
        lastName: 'Mbarga',
        residenceCountry: 'Canada',
        preferredLanguage: 'EN',
      })
      .expect(200);

    expect(citizenUpdate.body.data.user.profile).toMatchObject({
      firstName: 'Jean-Paul',
      lastName: 'Mbarga',
      residenceCountry: 'Canada',
      preferredLanguage: 'en',
    });

    // Consular agent (also non-admin) can update their own profile & language
    const agentUpdate = await request(app.getHttpServer())
      .patch('/api/v1/auth/me/profile')
      .set('Authorization', `Bearer ${consularAgentUser.accessToken}`)
      .send({
        firstName: 'Amina',
        preferredLanguage: 'en',
      })
      .expect(200);

    expect(agentUpdate.body.data.user.profile.firstName).toBe('Amina');
    expect(agentUpdate.body.data.user.profile.preferredLanguage).toBe('en');

    // Verify persistence via GET /api/v1/auth/me
    const meRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${citizenUser.accessToken}`)
      .expect(200);

    expect(meRes.body.data.user.profile.preferredLanguage).toBe('en');
    expect(meRes.body.data.user.profile.residenceCountry).toBe('Canada');
  });

  it('changes password self-service with Argon2id verification and localized security notification', async () => {
    const newPassword = 'UpdatedStrongPass456!';

    // Wrong current password rejected
    await request(app.getHttpServer())
      .post('/api/v1/auth/me/change-password')
      .set('Authorization', `Bearer ${citizenUser.accessToken}`)
      .send({
        currentPassword: 'WrongPassword999!',
        newPassword,
      })
      .expect(400);

    // Weak new password rejected by DTO validation
    await request(app.getHttpServer())
      .post('/api/v1/auth/me/change-password')
      .set('Authorization', `Bearer ${citizenUser.accessToken}`)
      .send({
        currentPassword: citizenUser.password,
        newPassword: 'short',
      })
      .expect(400);

    // Valid password change succeeds
    const changeRes = await request(app.getHttpServer())
      .post('/api/v1/auth/me/change-password')
      .set('Authorization', `Bearer ${citizenUser.accessToken}`)
      .send({
        currentPassword: citizenUser.password,
        newPassword,
      })
      .expect(200);

    expect(changeRes.body.data.changed).toBe(true);

    // Old password no longer works
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        identifier: citizenUser.email,
        password: citizenUser.password,
      })
      .expect(401);

    // New password works
    const relogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        identifier: citizenUser.email,
        password: newPassword,
      })
      .expect(200);

    expect(relogin.body.data.accessToken).toBeTruthy();

    // Security notification was persisted in the user's preferred language ('en')
    const securityNotif = await prisma.notification.findFirst({
      where: {
        recipientId: citizenUser.id,
        type: NotificationType.SYSTEM_SECURITY,
      },
      orderBy: { createdAt: 'desc' },
    });

    expect(securityNotif).not.toBeNull();
    expect(securityNotif?.title).toBe('Password updated');
  });

  it('localizes DB reference labels (roles, permissions, post types, countries) according to Accept-Language', async () => {
    // French request: English DB role name "Diaspora Member" becomes "Membre de la Diaspora"
    const meFr = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${citizenUser.accessToken}`)
      .set('Accept-Language', 'fr-FR,fr;q=0.9')
      .expect(200);

    expect(meFr.headers['content-language']).toBe('fr');
    expect(meFr.body.data.authorization.assignments[0].role.code).toBe(
      SYSTEM_ROLE_CODES.DIASPORA_MEMBER,
    );
    expect(meFr.body.data.authorization.assignments[0].role.name).toBe(
      'Membre de la Diaspora',
    );

    // English request: returns English role name
    const meEn = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${citizenUser.accessToken}`)
      .set('Accept-Language', 'en-US,en;q=0.9')
      .expect(200);

    expect(meEn.headers['content-language']).toBe('en');
    expect(meEn.body.data.authorization.assignments[0].role.name).toBe(
      'Diaspora Member',
    );

    // Network post types & countries localized bidirectionally
    const postTypesEn = await request(app.getHttpServer())
      .get('/api/v1/network/post-types')
      .set('Authorization', `Bearer ${citizenUser.accessToken}`)
      .set('Accept-Language', 'en')
      .expect(200);

    const embassy = (
      postTypesEn.body.data.items as Array<{ code: string; name: string }>
    ).find((pt) => pt.code === 'AMBASSADE');
    expect(embassy?.name).toBe('Embassy');

    const postTypesFr = await request(app.getHttpServer())
      .get('/api/v1/network/post-types')
      .set('Authorization', `Bearer ${citizenUser.accessToken}`)
      .set('Accept-Language', 'fr')
      .expect(200);

    const ambassade = (
      postTypesFr.body.data.items as Array<{ code: string; name: string }>
    ).find((pt) => pt.code === 'AMBASSADE');
    expect(ambassade?.name).toBe('Ambassade');

    const countriesEn = await request(app.getHttpServer())
      .get('/api/v1/network/countries')
      .set('Authorization', `Bearer ${citizenUser.accessToken}`)
      .set('Accept-Language', 'en')
      .expect(200);

    const germany = (
      countriesEn.body.data.items as Array<{ iso2Code: string; name: string }>
    ).find((c) => c.iso2Code === 'DE');
    expect(germany?.name).toBe('Germany');
  });
});
