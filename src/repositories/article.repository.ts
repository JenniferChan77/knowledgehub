import { pool } from '../db/pool.js';
import type { Article, ArticleSummary } from '../types/article.js';

// ---- Row shapes: what Postgres returns (flat), before we nest the author ----

interface AuthorColumns {
  authorId: number;
  authorName: string;
}
type ArticleRow = Omit<Article, 'author'> & AuthorColumns;
type ArticleSummaryRow = Omit<ArticleSummary, 'author'> & AuthorColumns;

// ---- Column lists: shared by every query, so all of them return the same shape ----

const ARTICLE_COLUMNS = `
  a.id,
  a.title,
  a.body,
  a.comment_count AS "commentCount",
  a.created_at    AS "createdAt",
  a.updated_at    AS "updatedAt",
  u.id            AS "authorId",
  u.name          AS "authorName"
`;

const SUMMARY_COLUMNS = `
  a.id,
  a.title,
  left(a.body, 200) AS excerpt,
  a.comment_count   AS "commentCount",
  a.created_at      AS "createdAt",
  a.updated_at      AS "updatedAt",
  u.id              AS "authorId",
  u.name            AS "authorName"
`;

// ---- Mappers: flat row -> nested object ----

function toArticle(row: ArticleRow): Article {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    commentCount: row.commentCount,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    author: { id: row.authorId, name: row.authorName },
  };
}

function toArticleSummary(row: ArticleSummaryRow): ArticleSummary {
  return {
    id: row.id,
    title: row.title,
    excerpt: row.excerpt,
    commentCount: row.commentCount,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    author: { id: row.authorId, name: row.authorName },
  };
}

export interface FindManyOptions {
  limit: number;
  cursorId?: number;
  authorId?: number;
}

export interface CreateArticleData {
  authorId: number;
  title: string;
  body: string;
}

export interface UpdateArticleData {
  title?: string;
  body?: string;
}

export const articleRepository = {
  async findMany(options: FindManyOptions): Promise<ArticleSummary[]> {
    const params: unknown[] = [];
    const conditions: string[] = [];

    if (options.cursorId !== undefined) {
      params.push(options.cursorId);
      // "Everything after the cursor article, in our sort order."
      // The subquery reads that article's exact created_at inside Postgres.
      conditions.push(
        `(a.created_at, a.id) < (SELECT created_at, id FROM articles WHERE id = $${params.length})`,
      );
    }

    if (options.authorId !== undefined) {
      params.push(options.authorId);
      conditions.push(`a.author_id = $${params.length}`);
    }

    params.push(options.limit);
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const { rows } = await pool.query<ArticleSummaryRow>(
      `SELECT ${SUMMARY_COLUMNS}
       FROM articles a
       JOIN users u ON u.id = a.author_id
       ${where}
       ORDER BY a.created_at DESC, a.id DESC
       LIMIT $${params.length}`,
      params,
    );
    return rows.map(toArticleSummary);
  },

  async findById(id: number): Promise<Article | null> {
    const { rows } = await pool.query<ArticleRow>(
      `SELECT ${ARTICLE_COLUMNS}
       FROM articles a
       JOIN users u ON u.id = a.author_id
       WHERE a.id = $1`,
      [id],
    );
    const row = rows[0];
    return row ? toArticle(row) : null;
  },

  // Used only to explain why an UPDATE/DELETE matched nothing: 404 or 403?
  async findAuthorId(id: number): Promise<number | null> {
    const { rows } = await pool.query<{ authorId: number }>(
      'SELECT author_id AS "authorId" FROM articles WHERE id = $1',
      [id],
    );
    return rows[0]?.authorId ?? null;
  },

  async create(data: CreateArticleData): Promise<Article> {
    const { rows } = await pool.query<ArticleRow>(
      `WITH inserted AS (
         INSERT INTO articles (author_id, title, body)
         VALUES ($1, $2, $3)
         RETURNING *
       )
       SELECT ${ARTICLE_COLUMNS}
       FROM inserted a
       JOIN users u ON u.id = a.author_id`,
      [data.authorId, data.title, data.body],
    );
    const row = rows[0];
    if (!row) throw new Error('INSERT ... RETURNING returned no row');
    return toArticle(row);
  },

  // Returns null if no row matched: the article doesn't exist OR isn't this author's.
  async update(id: number, authorId: number, data: UpdateArticleData): Promise<Article | null> {
    const { rows } = await pool.query<ArticleRow>(
      `WITH updated AS (
         UPDATE articles
         SET title      = COALESCE($3, title),
             body       = COALESCE($4, body),
             updated_at = now()
         WHERE id = $1 AND author_id = $2
         RETURNING *
       )
       SELECT ${ARTICLE_COLUMNS}
       FROM updated a
       JOIN users u ON u.id = a.author_id`,
      [id, authorId, data.title ?? null, data.body ?? null],
    );
    const row = rows[0];
    return row ? toArticle(row) : null;
  },

  // Returns false if no row matched. Comments are removed by ON DELETE CASCADE.
  async delete(id: number, authorId: number): Promise<boolean> {
    const result = await pool.query('DELETE FROM articles WHERE id = $1 AND author_id = $2', [
      id,
      authorId,
    ]);
    return (result.rowCount ?? 0) > 0;
  },
};
