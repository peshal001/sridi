import { Router } from 'express';
import authRoutes from './authRoutes';
import catalogRoutes from './catalogRoutes';
import propertyRoutes from './propertyRoutes';
import publicDetailRoutes from './publicDetailRoutes';
import interactionRoutes from './interactionRoutes';
import adminRoutes from './adminRoutes';
import { sendSuccess } from '../utils/response';

const router = Router();

router.get('/health', (_req, res) =>
  sendSuccess(res, { status: 'ok', service: 'sridi-api', version: '1.0.0' }),
);

router.use('/auth', authRoutes);
router.use('/', catalogRoutes);
router.use('/properties', propertyRoutes);
router.use('/', publicDetailRoutes);
router.use('/', interactionRoutes);
router.use('/admin', adminRoutes);

export default router;
