import Joi from 'joi';

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'test', 'production')
    .default('development'),

  APP_NAME: Joi.string().default('minrex-api'),

  APP_PORT: Joi.number().port().default(3000),

  API_PREFIX: Joi.string().default('api'),

  API_VERSION: Joi.string().default('v1'),

  DATABASE_URL: Joi.string().required(),

  REDIS_HOST: Joi.string().default('localhost'),

  REDIS_PORT: Joi.number().port().default(6379),

  REDIS_PASSWORD: Joi.string().allow('').optional(),

  LOG_LEVEL: Joi.string()
    .valid('fatal', 'error', 'warn', 'info', 'debug', 'trace')
    .default('info'),

  LOG_PRETTY: Joi.boolean().truthy('true').falsy('false').default(false),

  CORS_ORIGINS: Joi.string().default(
    'http://localhost:3000,http://localhost:5173',
  ),

  CORS_CREDENTIALS: Joi.boolean().truthy('true').falsy('false').default(true),

  MAIL_HOST: Joi.string().required(),
  MAIL_PORT: Joi.number().port().default(1025),
  MAIL_SECURE: Joi.boolean().truthy('true').falsy('false').default(false),

  MAIL_USER: Joi.string().allow('').optional(),
  MAIL_PASSWORD: Joi.string().allow('').optional(),

  MAIL_FROM: Joi.string().email().required(),
  MAIL_FROM_NAME: Joi.string().default('MINREX'),
  MAIL_REPLY_TO: Joi.string().email().allow('').optional(),

  MAIL_POOL: Joi.boolean().truthy('true').falsy('false').default(true),
  MAIL_MAX_CONNECTIONS: Joi.number().integer().min(1).max(40).default(4),
  MAIL_MAX_MESSAGES: Joi.number().integer().min(1).default(100),
  MAIL_RATE_LIMIT: Joi.number().integer().min(1).default(5),
  MAIL_RATE_DELTA_MS: Joi.number().integer().min(100).default(1000),
  MAIL_CONNECTION_TIMEOUT_MS: Joi.number().integer().min(1000).default(10000),
  MAIL_SOCKET_TIMEOUT_MS: Joi.number().integer().min(1000).default(15000),

  SMS_PROVIDER: Joi.string()
    .valid('mock', 'twilio', 'brevo', 'infobip', 'webhook')
    .default('mock'),
  SMS_SENDER_ID: Joi.string().max(30).default('MINREX-CMR'),
  SMS_API_URL: Joi.string().uri().allow('').optional(),
  SMS_API_KEY: Joi.string().allow('').optional(),
  SMS_API_SECRET: Joi.string().allow('').optional(),
  SMS_ACCOUNT_SID: Joi.string().allow('').optional(),
  SMS_FROM_NUMBER: Joi.string().allow('').optional(),
  EXPOSE_DEV_OTP_IN_RESPONSE: Joi.boolean().truthy('true').falsy('false').default(false),

  FRONTEND_URL: Joi.string().uri().required(),

  JWT_ACCESS_SECRET: Joi.string().min(32).required(),

  JWT_ACCESS_TTL_SECONDS: Joi.number().integer().positive().default(900),

  JWT_REFRESH_TTL_SECONDS: Joi.number().integer().positive().default(604800),
  ALLOW_DEV_ENDPOINTS: Joi.boolean().truthy('true').falsy('false').default(false),
  SWAGGER_ENABLED: Joi.boolean().truthy('true').falsy('false').optional(),
  AI_ENABLED: Joi.boolean().truthy('true').falsy('false').default(true),
  AI_PROVIDER: Joi.string().valid('gemini', 'ollama', 'mock').default('gemini').optional(),
  AI_API_KEY: Joi.string().allow('').optional(),
  GEMINI_API_KEY: Joi.string().allow('').optional(),
  AI_MODEL: Joi.string().allow('').optional(),
  AI_TEMPERATURE: Joi.number().min(0).max(2).default(0.2),
  AI_MAX_OUTPUT_TOKENS: Joi.number().integer().min(64).max(8192).default(1200),
  AI_REQUEST_TIMEOUT_MS: Joi.number().integer().min(1000).max(120000).optional(),
  AI_TIMEOUT_MS: Joi.number().integer().min(1000).max(120000).optional(),

  DYNAMIC_TRANSLATION_ENABLED: Joi.boolean()
    .truthy('true')
    .falsy('false')
    .default(false),
  LIBRETRANSLATE_URL: Joi.string().uri().allow('').optional(),
  LIBRETRANSLATE_API_KEY: Joi.string().allow('').optional(),
  LIBRETRANSLATE_TIMEOUT_MS: Joi.number()
    .integer()
    .min(500)
    .max(10000)
    .default(2500),
  TRANSLATION_REDIS_TTL_SECONDS: Joi.number()
    .integer()
    .min(60)
    .default(2592000),
  TRANSLATION_EPHEMERAL_TTL_SECONDS: Joi.number()
    .integer()
    .min(60)
    .default(604800),
  TRANSLATION_MAX_CONCURRENCY: Joi.number()
    .integer()
    .min(1)
    .max(16)
    .default(4),
  TRANSLATION_MAX_SYNC_MISSES: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(20),
});
