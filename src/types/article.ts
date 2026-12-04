export interface ArticleAuthor {
  id: number;
  name: string;
}

// One article, as returned by GET /articles/:id, POST and PATCH.
export interface Article {
  id: number;
  title: string;
  body: string;
  commentCount: number;
  createdAt: Date;
  updatedAt: Date;
  author: ArticleAuthor;
}

// An item in the list: everything except the full body, plus a short excerpt.
export type ArticleSummary = Omit<Article, 'body'> & { excerpt: string };
