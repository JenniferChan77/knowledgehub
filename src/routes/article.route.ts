import { Router } from 'express';
import { articleController } from '../controllers/article.controller.js';
import { authenticate } from '../middlewares/authenticate.js';

export const articleRouter = Router();

articleRouter.get('/', articleController.list);
articleRouter.get('/:id', articleController.getById);
articleRouter.post('/', authenticate, articleController.create);
articleRouter.patch('/:id', authenticate, articleController.update);
articleRouter.delete('/:id', authenticate, articleController.remove);
