import { Router } from 'express';
import { getPropertyBySlugOrId } from '../controllers/propertyController';
import { optionalAuth } from '../middleware/auth';

const router = Router();
router.get('/properties/:slugOrId', optionalAuth, getPropertyBySlugOrId);

export default router;
