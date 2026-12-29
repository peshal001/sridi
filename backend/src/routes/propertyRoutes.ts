import { Router } from 'express';
import * as props from '../controllers/propertyController';
import { requireAuth, requireRole } from '../middleware/auth';
import { uploadImagesHandler } from '../middleware/upload';
import { validate } from '../middleware/validate';
import { createPropertySchema, imageOrderSchema, statusUpdateSchema, updatePropertySchema } from '../validators/schemas';

const router = Router();

router.get('/mine', requireAuth, requireRole('SELLER', 'ADMIN'), props.getMyProperties);
router.get('/seller/stats', requireAuth, requireRole('SELLER', 'ADMIN'), props.getSellerStatistics);
router.post('/', requireAuth, requireRole('SELLER', 'ADMIN'), uploadImagesHandler, validate(createPropertySchema), props.createProperty);
router.patch('/:id', requireAuth, requireRole('SELLER', 'ADMIN'), uploadImagesHandler, validate(updatePropertySchema), props.updateProperty);
router.delete('/:id', requireAuth, requireRole('SELLER', 'ADMIN'), props.deleteProperty);
router.post('/:id/submit', requireAuth, requireRole('SELLER', 'ADMIN'), props.submitProperty);
router.patch('/:id/status', requireAuth, requireRole('SELLER', 'ADMIN'), validate(statusUpdateSchema), props.updateListingStatus);
router.put('/:id/images/order', requireAuth, requireRole('SELLER', 'ADMIN'), validate(imageOrderSchema), props.reorderImages);
router.delete('/:id/images/:imageId', requireAuth, requireRole('SELLER', 'ADMIN'), props.deletePropertyImage);

export default router;
