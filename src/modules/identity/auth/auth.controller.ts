import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';

import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiHeader,
} from '@nestjs/swagger';

import type {
  Request,
  Response,
} from 'express';

import {
  AuthorizationService,
} from '../authorization/authorization.service.js';

import {
  AuthService,
} from './auth.service.js';

import {
  DevActivateDto,
} from './dto/dev-activate.dto.js';

import {
  DevGrantAdminDto,
} from './dto/dev-grant-admin.dto.js';

import {
  ForgotPasswordDto,
} from './dto/forgot-password.dto.js';

import {
  LoginDto,
} from './dto/login.dto.js';

import {
  ChangeMyPasswordDto,
} from './dto/change-my-password.dto.js';

import {
  ConsularChallengeDto,
} from './dto/consular-challenge.dto.js';

import {
  UpdateMyProfileDto,
} from './dto/update-my-profile.dto.js';

import {
  ConsularVerifyDto,
} from './dto/consular-verify.dto.js';

import {
  RegisterDto,
} from './dto/register.dto.js';

import {
  RequestOtpDto,
} from './dto/request-otp.dto.js';

import {
  ResendVerificationDto,
} from './dto/resend-verification.dto.js';

import {
  ResetPasswordDto,
} from './dto/reset-password.dto.js';

import {
  VerifyEmailDto,
} from './dto/verify-email.dto.js';

import {
  VerifyOtpDto,
} from './dto/verify-otp.dto.js';

import {
  AccessTokenGuard,
} from './guards/access-token.guard.js';

import type {
  AuthenticatedRequest,
} from './interfaces/authenticated-request.interface.js';

import {
  AuthRateLimitGuard,
} from './guards/auth-rate-limit.guard.js';

import {
  AuthCookieGuard,
} from './guards/auth-cookie.guard.js';

import {
  DevEndpointsGuard,
} from './guards/dev-endpoints.guard.js';

@ApiTags(
  'Authentication',
)
@Controller(
  'auth',
)
@UseGuards(
  AuthRateLimitGuard,
)
export class AuthController {
  constructor(
    private readonly authService:
      AuthService,

    private readonly authorizationService:
      AuthorizationService,
  ) {}

  /*
  |--------------------------------------------------------------------------
  | DEV ACTIVATE (TEMPORARY TESTING ENDPOINT)
  |--------------------------------------------------------------------------
  */

  @Post(
    'dev-activate',
  )
  @UseGuards(
    DevEndpointsGuard,
  )
  @HttpCode(
    HttpStatus.OK,
  )
  @ApiOperation({
    summary:
      '[DEV ONLY] Set user status to ACTIVE and mark email as verified',
  })
  @ApiOkResponse({
    description:
      'User account activated successfully.',
  })
  @ApiNotFoundResponse({
    description:
      'User not found.',
  })
  devActivate(
    @Body()
    dto:
      DevActivateDto,
  ) {
    return this.authService.devActivate(
      dto,
    );
  }

  /*
  |--------------------------------------------------------------------------
  | DEV GRANT PLATFORM ADMIN (TEMPORARY TESTING ENDPOINT)
  |--------------------------------------------------------------------------
  */

  @Post(
    'dev-grant-admin',
  )
  @UseGuards(
    DevEndpointsGuard,
  )
  @HttpCode(
    HttpStatus.OK,
  )
  @ApiOperation({
    summary:
      '[DEV ONLY] Grant PLATFORM_ADMIN role to a user account for testing',
  })
  @ApiOkResponse({
    description:
      'PLATFORM_ADMIN role granted successfully.',
  })
  @ApiNotFoundResponse({
    description:
      'User not found.',
  })
  devGrantAdmin(
    @Body()
    dto:
      DevGrantAdminDto,
  ) {
    return this.authService.devGrantAdmin(
      dto,
    );
  }

  /*
  |--------------------------------------------------------------------------
  | REGISTER
  |--------------------------------------------------------------------------
  */

  @Post(
    'register',
  )
  @ApiOperation({
    summary:
      'Register a new MINREX user account',
  })
  @ApiCreatedResponse({
    description:
      'Account created successfully. Email verification is required.',
  })
  @ApiBadRequestResponse({
    description:
      'Invalid registration data.',
  })
  @ApiConflictResponse({
    description:
      'An account already exists with the supplied email or username.',
  })
  register(
    @Body()
    dto:
      RegisterDto,
  ) {
    return this.authService.register(
      dto,
    );
  }

  /*
  |--------------------------------------------------------------------------
  | VERIFY EMAIL
  |--------------------------------------------------------------------------
  */

  @Post(
    'verify-email',
  )
  @HttpCode(
    HttpStatus.OK,
  )
  @ApiOperation({
    summary:
      'Verify the email address of a MINREX account',
  })
  @ApiOkResponse({
    description:
      'Email address verified successfully.',
  })
  @ApiBadRequestResponse({
    description:
      'Verification token is invalid or expired.',
  })
  verifyEmail(
    @Body()
    dto:
      VerifyEmailDto,
  ) {
    return this.authService.verifyEmail(
      dto,
    );
  }

  /*
  |--------------------------------------------------------------------------
  | FORGOT PASSWORD
  |--------------------------------------------------------------------------
  */

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Request a password reset link by email',
  })
  @ApiOkResponse({
    description:
      'If an active account matches the supplied email, a password reset link has been sent.',
  })
  @ApiBadRequestResponse({
    description: 'Invalid email address.',
  })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  /*
  |--------------------------------------------------------------------------
  | RESET PASSWORD
  |--------------------------------------------------------------------------
  */

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Reset account password using a valid one-time token',
  })
  @ApiOkResponse({
    description:
      'Password reset successfully and all previous sessions revoked.',
  })
  @ApiBadRequestResponse({
    description:
      'Reset token is invalid or expired, or the new password does not meet security policy.',
  })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  /*
  |--------------------------------------------------------------------------
  | RESEND VERIFICATION
  |--------------------------------------------------------------------------
  */

  @Post(
    'resend-verification',
  )
  @HttpCode(
    HttpStatus.OK,
  )
  @ApiOperation({
    summary:
      'Request a new email verification token',
  })
  @ApiOkResponse({
    description:
      'Verification request processed successfully.',
  })
  @ApiBadRequestResponse({
    description:
      'Invalid request data.',
  })
  resendVerification(
    @Body()
    dto:
      ResendVerificationDto,
  ) {
    return this.authService.resendVerification(
      dto,
    );
  }

  /*
  |--------------------------------------------------------------------------
  | LOGIN
  |--------------------------------------------------------------------------
  */

  @Post(
    'login',
  )
  @HttpCode(
    HttpStatus.OK,
  )
  @ApiOperation({
    summary:
      'Sign in using an email address or username',
  })
  @ApiOkResponse({
    description:
      'Authentication successful.',
  })
  @ApiBadRequestResponse({
    description:
      'Invalid login request.',
  })
  @ApiUnauthorizedResponse({
    description:
      'Invalid email, username or password.',
  })
  @ApiForbiddenResponse({
    description:
      'The account is not verified, suspended or disabled.',
  })
  async login(
    @Body()
    dto:
      LoginDto,

    @Req()
    request:
      Request,

    @Res({
      passthrough:
        true,
    })
    response:
      Response,
  ) {
    const result =
      await this.authService.login(
        dto,
        {
          ipAddress:
            request.ip ??
            null,

          userAgent:
            request.headers[
              'user-agent'
            ] ??
            null,
        },
      );

    this.setRefreshCookie(
      request,
      response,
      result.refreshToken,
      result.refreshTokenExpiresAt,
    );

    return this.formatAuthResponse(request, result);
  }

  /*
  |--------------------------------------------------------------------------
  | AUTH METHODS DISCOVERY
  |--------------------------------------------------------------------------
  */

  @Get('methods')
  @ApiOperation({
    summary: 'Discover enabled authentication methods and OTP delivery capabilities',
  })
  @ApiOkResponse({
    description: 'Available authentication capabilities.',
  })
  getAuthMethods() {
    return this.authService.getAuthMethods();
  }

  /*
  |--------------------------------------------------------------------------
  | OTP AUTHENTICATION (SMS / EMAIL)
  |--------------------------------------------------------------------------
  */

  @Post('otp/request')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Request a 6-digit login OTP via SMS or Email fallback',
  })
  @ApiOkResponse({
    description: 'OTP request processed.',
  })
  requestOtp(@Body() dto: RequestOtpDto) {
    return this.authService.requestOtp(dto);
  }

  @Post('otp/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Verify a 6-digit OTP and open an authenticated session',
  })
  @ApiOkResponse({
    description: 'OTP verified and authentication session issued.',
  })
  async verifyOtp(
    @Body() dto: VerifyOtpDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.verifyOtp(dto, {
      ipAddress: request.ip ?? null,
      userAgent: request.headers['user-agent'] ?? null,
    });

    this.setRefreshCookie(
      request,
      response,
      result.refreshToken,
      result.refreshTokenExpiresAt,
    );

    return this.formatAuthResponse(request, result);
  }

  /*
  |--------------------------------------------------------------------------
  | CONSULAR IDENTITY AUTHENTICATION (KYC + 2FA OTP)
  |--------------------------------------------------------------------------
  */

  @Post('consular/challenge')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Initiate consular identity login with birth date and 2FA OTP dispatch',
  })
  @ApiOkResponse({
    description: 'Consular identity matched and second-factor OTP sent.',
  })
  requestConsularChallenge(@Body() dto: ConsularChallengeDto) {
    return this.authService.requestConsularChallenge(dto);
  }

  @Post('consular/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Complete consular identity authentication with the 2FA OTP code',
  })
  @ApiOkResponse({
    description: 'Consular login verified and authentication session issued.',
  })
  async verifyConsularChallenge(
    @Body() dto: ConsularVerifyDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.verifyConsularChallenge(dto, {
      ipAddress: request.ip ?? null,
      userAgent: request.headers['user-agent'] ?? null,
    });

    this.setRefreshCookie(
      request,
      response,
      result.refreshToken,
      result.refreshTokenExpiresAt,
    );

    return this.formatAuthResponse(request, result);
  }

  /*
  |--------------------------------------------------------------------------
  | REFRESH
  |--------------------------------------------------------------------------
  */

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthCookieGuard)
  @ApiOperation({
    summary: 'Refresh access token and rotate the refresh token',
  })
  @ApiHeader({
    name: 'x-minrex-client',
    required: true,
    description: 'Must contain the value "web".',
  })
  @ApiOkResponse({
    description: 'Access token renewed and refresh cookie rotated.',
  })
  @ApiUnauthorizedResponse({
    description: 'Refresh token is missing, invalid, expired or reused.',
  })
  @ApiForbiddenResponse({
    description: 'Request header is missing or origin is not allowed.',
  })
  async refresh(
    @Req()
    request: Request,
  
    @Res({ passthrough: true })
    response: Response,
  ) {
    response.setHeader('Cache-Control', 'no-store');

    const isSecure = this.isSecureRequest(request);
    const bodyRecord =
      request.body && typeof request.body === 'object'
        ? (request.body as Record<string, unknown>)
        : undefined;

    const rawRefreshToken: unknown =
      request.cookies?.['minrex_refresh_token'] ??
      bodyRecord?.['refreshToken'] ??
      request.headers['x-refresh-token'];
  
    try {
      const result =
        await this.authService.refresh(rawRefreshToken);
  
      const {
        refreshToken,
        refreshTokenExpiresAt,
      } = result;
  
      response.cookie(
        'minrex_refresh_token',
        refreshToken,
        {
          httpOnly: true,
          secure: isSecure,
          sameSite: 'lax',
          expires: refreshTokenExpiresAt,
          path: '/',
        },
      );
  
      return this.formatAuthResponse(request, result);
    } catch (error) {
      /*
       * Clear invalid authentication cookies.
       * Preserve the cookie on database or infrastructure errors.
       */
      if (error instanceof UnauthorizedException) {
        response.clearCookie(
          'minrex_refresh_token',
          {
            httpOnly: true,
            secure: isSecure,
            sameSite: 'lax',
            path: '/',
          },
        );
        response.clearCookie(
          'minrex_refresh_token',
          {
            httpOnly: true,
            secure: isSecure,
            sameSite: 'lax',
            path: '/api/v1/auth',
          },
        );
      }
  
      throw error;
    }
  }

  /*
  |--------------------------------------------------------------------------
  | LOGOUT
  |--------------------------------------------------------------------------
  */

  @Post(
    'logout',
  )
  @HttpCode(
    HttpStatus.OK,
  )
  @ApiOperation({
    summary:
      'Sign out from the current session',
  })
  @ApiOkResponse({
    description:
      'Current authentication session revoked successfully.',
  })
  async logout(
    @Req()
    request:
      Request,

    @Res({
      passthrough:
        true,
    })
    response:
      Response,
  ) {
    const isSecure = this.isSecureRequest(request);
    const bodyRecord =
      request.body && typeof request.body === 'object'
        ? (request.body as Record<string, unknown>)
        : undefined;

    const refreshToken =
      (request.cookies?.['minrex_refresh_token'] as string | undefined) ??
      (typeof bodyRecord?.['refreshToken'] === 'string'
        ? bodyRecord['refreshToken']
        : undefined);

    const result =
      await this.authService.logout(
        refreshToken,
      );

    response.clearCookie(
      'minrex_refresh_token',
      {
        httpOnly:
          true,

        secure:
          isSecure,

        sameSite:
          'lax',

        path:
          '/',
      },
    );

    response.clearCookie(
      'minrex_refresh_token',
      {
        httpOnly:
          true,

        secure:
          isSecure,

        sameSite:
          'lax',

        path:
          '/api/v1/auth',
      },
    );

    return result;
  }

  private formatAuthResponse<T extends { refreshToken?: string }>(
    request: Request,
    result: T,
  ): Omit<T, 'refreshToken'> | T {
    if (request.get('x-minrex-client') === 'web') {
      const webSafePayload: Partial<T> & Record<string, unknown> = {
        ...result,
      };
      delete webSafePayload.refreshToken;
      return webSafePayload as Omit<T, 'refreshToken'>;
    }
    return result;
  }

  private setRefreshCookie(
    request: Request,
    response: Response,
    refreshToken: string,
    refreshTokenExpiresAt: Date,
  ): void {
    response.cookie('minrex_refresh_token', refreshToken, {
      httpOnly: true,
      secure: this.isSecureRequest(request),
      sameSite: 'lax',
      expires: refreshTokenExpiresAt,
      path: '/',
    });
  }

  private isSecureRequest(request: Request): boolean {
    return (
      request.secure ||
      request.headers['x-forwarded-proto'] === 'https'
    );
  }

  /*
  |--------------------------------------------------------------------------
  | CURRENT AUTHENTICATED USER
  |--------------------------------------------------------------------------
  */

  @Get(
    'me',
  )
  @UseGuards(
    AccessTokenGuard,
  )
  @ApiBearerAuth(
    'access-token',
  )
  @ApiOperation({
    summary:
      'Get the current user and authorization context',
  })
  @ApiOkResponse({
    description:
      'Authenticated user and current authorization context returned successfully.',
  })
  @ApiUnauthorizedResponse({
    description:
      'Access token is missing, invalid, expired or belongs to a revoked session.',
  })
  async me(
    @Req()
    request:
      AuthenticatedRequest,
  ) {
    /*
     * Authentication information and authorization
     * information are intentionally retrieved from
     * current database state.
     */
    const [
      currentUser,
      authorization,
    ] =
      await Promise.all([
        this.authService.getCurrentUser(
          request.auth.userId,
        ),

        this.authorizationService.getUserAuthorizationContext(
          request.auth.userId,
        ),
      ]);

    return {
      user:
        currentUser.user,

      authorization,
    };
  }

  /*
  |--------------------------------------------------------------------------
  | SELF-SERVICE PROFILE & LANGUAGE PREFERENCE
  |--------------------------------------------------------------------------
  */

  @Patch('me/profile')
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Update current user profile and language preference',
  })
  @ApiOkResponse({
    description: 'User profile updated successfully.',
  })
  @ApiBadRequestResponse({
    description: 'Invalid profile or language data.',
  })
  @ApiConflictResponse({
    description: 'Phone number is already associated with another account.',
  })
  @ApiUnauthorizedResponse({
    description: 'Access token is missing, invalid, or expired.',
  })
  updateMyProfile(
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateMyProfileDto,
  ) {
    return this.authService.updateMyProfile(request.auth.userId, dto);
  }

  /*
  |--------------------------------------------------------------------------
  | SELF-SERVICE PASSWORD CHANGE
  |--------------------------------------------------------------------------
  */

  @Post('me/change-password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Change current user account password',
  })
  @ApiOkResponse({
    description: 'Account password changed successfully.',
  })
  @ApiBadRequestResponse({
    description: 'Current password is invalid or new password does not meet requirements.',
  })
  @ApiUnauthorizedResponse({
    description: 'Access token is missing, invalid, or expired.',
  })
  changeMyPassword(
    @Req() request: AuthenticatedRequest,
    @Body() dto: ChangeMyPasswordDto,
  ) {
    return this.authService.changeMyPassword(
      request.auth.userId,
      dto,
      request.auth.sessionId,
    );
  }
}