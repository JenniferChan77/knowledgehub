import { ForbiddenError, NotFoundError } from '../errors/AppError.js';
import { articleRepository } from '../repositories/article.repository.js';
import type { Article, ArticleSummary } from '../types/article.js';
import { encodeCursor } from '../utils/cursor.js';
import type {
  CreateArticleInput,
  ListArticlesQuery,
  UpdateArticleInput,
} from '../validators/article.validator.js';

export interface ArticlePage {
  items: ArticleSummary[];
  nextCursor: string | null;
}

function articleNotFound(id: number): NotFoundError {
  return new NotFoundError(`Article ${id} not found`, 'ARTICLE_NOT_FOUND');
}

// An UPDATE/DELETE matched no row. Find out why, and throw the right error.
async function throwNotFoundOrForbidden(id: number): Promise<never> {
  const authorId = await articleRepository.findAuthorId(id);
  if (authorId === null) {
    throw articleNotFound(id);
  }
  throw new ForbiddenError('Only the author can change this article', 'NOT_ARTICLE_AUTHOR');
}

export const articleService = {
  async list(query: ListArticlesQuery): Promise<ArticlePage> {
    // Ask for ONE extra row: if it comes back, there is a next page.
    const rows = await articleRepository.findMany({ ...query, limit: query.limit + 1 });

    const hasMore = rows.length > query.limit;
    const items = hasMore ? rows.slice(0, query.limit) : rows;
    const lastItem = items.at(-1);

    return {
      items,
      nextCursor: hasMore && lastItem ? encodeCursor(lastItem.id) : null,
    };
  },

  async getById(id: number): Promise<Article> {
    const article = await articleRepository.findById(id);
    if (!article) {
      throw articleNotFound(id);
    }
    return article;
  },

  create(authorId: number, input: CreateArticleInput): Promise<Article> {
    return articleRepository.create({ authorId, ...input });
  },

  async update(id: number, userId: number, input: UpdateArticleInput): Promise<Article> {
    const article = await articleRepository.update(id, userId, input);
    if (!article) {
      return throwNotFoundOrForbidden(id);
    }
    return article;
  },

  async remove(id: number, userId: number): Promise<void> {
    const deleted = await articleRepository.delete(id, userId);
    if (!deleted) {
      await throwNotFoundOrForbidden(id);
    }
  },
};
