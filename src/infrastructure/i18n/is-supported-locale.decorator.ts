import { Transform } from 'class-transformer';
import {
  registerDecorator,
  type ValidationArguments,
  type ValidationOptions,
} from 'class-validator';
import {
  getEnabledLocaleCodes,
  isSupportedLocale,
  normalizeLocale,
} from './supported-locales.js';

export function TransformLocale() {
  return Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') {
      return value;
    }
    const normalized = normalizeLocale(value);
    return normalized ?? value.trim().toLowerCase();
  });
}

export function IsSupportedLocale(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isSupportedLocale',
      target: object.constructor,
      propertyName,
      options: {
        message: (args: ValidationArguments) =>
          `${args.property} must be one of the supported locales: ${getEnabledLocaleCodes().join(', ')}`,
        ...validationOptions,
      },
      validator: {
        validate(value: unknown): boolean {
          return typeof value === 'string' && isSupportedLocale(value);
        },
      },
    });
  };
}
