import type { Request, Response } from 'express';
import { getAuthUser } from '../middlewares/authenticate.js';
import { articleService } from '../services/article.service.js';
import {
  parseCreateArticleInput,
  parseListArticlesQuery,
  parseUpdateArticleInput,
} from '../validators/article.validator.js';
import { parsePositiveInt } from '../validators/common.validator.js';

export const articleController = {
  async list(req: Request, res: Response): Promise<void> {
    const query = parseListArticlesQuery(req.query);
    const page = await articleService.list(query);
    res.status(200).json({ data: page.items, meta: { nextCursor: page.nextCursor } });
  },

  async getById(req: Request, res: Response): Promise<void> {
    const id = parsePositiveInt(req.params.id, 'id');
    const article = await articleService.getById(id);
    res.status(200).json({ data: article });
  },

  async create(req: Request, res: Response): Promise<void> {
    const { id: userId } = getAuthUser(req);
    const input = parseCreateArticleInput(req.body);
    const article = await articleService.create(userId, input);

    res.status(201).location(`/api/v1/articles/${article.id}`).json({ data: article });
  },

  async update(req: Request, res: Response): Promise<void> {
    const { id: userId } = getAuthUser(req);
    const id = parsePositiveInt(req.params.id, 'id');
    const input = parseUpdateArticleInput(req.body);
    const article = await articleService.update(id, userId, input);
    res.status(200).json({ data: article });
  },

  async remove(req: Request, res: Response): Promise<void> {
    const { id: userId } = getAuthUser(req);
    const id = parsePositiveInt(req.params.id, 'id');
    await articleService.remove(id, userId);
    res.status(204).end();
  },
};
