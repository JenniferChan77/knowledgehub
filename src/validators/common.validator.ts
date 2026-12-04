import { ValidationError } from '../errors/AppError.js';

// Postgres INTEGER max. Bigger ids would make Postgres throw "out of range" (a 500).
const MAX_INT = 2_147_483_647;

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function requireObject(body: unknown): Record<string, unknown> {
  if (!isObject(body)) {
    throw new ValidationError([{ field: 'body', message: 'must be a JSON object' }]);
  }
  return body;
}

// For URL params and query values, which are always strings: "42" -> 42.
export function parsePositiveInt(value: unknown, field: string): number {
  const number = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN;
  if (!Number.isInteger(number) || number < 1 || number > MAX_INT) {
    throw new ValidationError([{ field, message: 'must be a positive integer' }]);
  }
  return number;
}
