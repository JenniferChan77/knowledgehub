import { ValidationError, type ErrorDetail } from '../errors/AppError.js';
import { decodeCursor } from '../utils/cursor.js';
import { parsePositiveInt, requireObject } from './common.validator.js';

export interface CreateArticleInput {
  title: string;
  body: string;
}

export interface UpdateArticleInput {
  title?: string;
  body?: string;
}

export interface ListArticlesQuery {
  limit: number;
  cursorId?: number;
  authorId?: number;
}

const TITLE_MAX_LENGTH = 200; // same as the CHECK in migration 002
const BODY_MAX_LENGTH = 50_000;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

function isValidTitle(value: unknown): value is string {
  return (
    typeof value === 'string' && value.trim().length >= 1 && value.trim().length <= TITLE_MAX_LENGTH
  );
}

function isValidBody(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length >= 1 && value.length <= BODY_MAX_LENGTH;
}

export function parseCreateArticleInput(input: unknown): CreateArticleInput {
  const { title, body } = requireObject(input);

  const details: ErrorDetail[] = [];
  if (!isValidTitle(title)) {
    details.push({ field: 'title', message: `must be 1 to ${TITLE_MAX_LENGTH} characters` });
  }
  if (!isValidBody(body)) {
    details.push({ field: 'body', message: `must be 1 to ${BODY_MAX_LENGTH} characters` });
  }

  if (!isValidTitle(title) || !isValidBody(body)) {
    throw new ValidationError(details);
  }

  return { title: title.trim(), body };
}

// PATCH: every field is optional, but at least one must be present.
export function parseUpdateArticleInput(input: unknown): UpdateArticleInput {
  const { title, body } = requireObject(input);

  const details: ErrorDetail[] = [];
  if (title === undefined && body === undefined) {
    details.push({ field: 'request', message: 'must include title and/or body' });
  }
  if (title !== undefined && !isValidTitle(title)) {
    details.push({ field: 'title', message: `must be 1 to ${TITLE_MAX_LENGTH} characters` });
  }
  if (body !== undefined && !isValidBody(body)) {
    details.push({ field: 'body', message: `must be 1 to ${BODY_MAX_LENGTH} characters` });
  }

  if (details.length > 0) {
    throw new ValidationError(details);
  }

  return {
    title: typeof title === 'string' ? title.trim() : undefined,
    body: typeof body === 'string' ? body : undefined,
  };
}

export function parseListArticlesQuery(query: unknown): ListArticlesQuery {
  const { limit, cursor, authorId } = requireObject(query);
  const result: ListArticlesQuery = { limit: DEFAULT_LIMIT };

  if (limit !== undefined) {
    // Too big is not an error: just cap it.
    result.limit = Math.min(parsePositiveInt(limit, 'limit'), MAX_LIMIT);
  }

  if (cursor !== undefined) {
    const cursorId = typeof cursor === 'string' ? decodeCursor(cursor) : null;
    if (cursorId === null) {
      throw new ValidationError([{ field: 'cursor', message: 'is invalid' }]);
    }
    result.cursorId = cursorId;
  }

  if (authorId !== undefined) {
    result.authorId = parsePositiveInt(authorId, 'authorId');
  }

  return result;
}
