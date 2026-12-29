import { Router } from 'express';
import * as admin from '../controllers/adminController';
import { requireAuth, requireRole } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  amenitySchema,
  approvalSchema,
  categorySchema,
  featureSchema,
  reportReviewSchema,
  settingsSchema,
  userStatusSchema,
} from '../validators/schemas';

const router = Router();
router.use(requireAuth, requireRole('ADMIN'));

router.get('/stats', admin.getDashboardStats);
router.get('/activity-logs', admin.getActivityLogs);
router.get('/settings', admin.getSettings);
router.patch('/settings', validate(settingsSchema), admin.updateSettings);

router.get('/users', admin.getUsers);
router.patch('/users/:id/status', validate(userStatusSchema), admin.setUserSuspension);

router.get('/properties', admin.getAllPropertiesAdmin);
router.get('/approvals', admin.getPendingQueue);
router.patch('/properties/:id/review', validate(approvalSchema), admin.reviewProperty);
router.patch('/properties/:id/feature', validate(featureSchema), admin.toggleFeatured);

router.post('/categories', validate(categorySchema), admin.createCategory);
router.patch('/categories/:id', validate(categorySchema.partial()), admin.updateCategory);
router.delete('/categories/:id', admin.deleteCategory);

router.post('/amenities', validate(amenitySchema), admin.createAmenity);
router.patch('/amenities/:id', validate(amenitySchema.partial()), admin.updateAmenity);
router.delete('/amenities/:id', admin.deleteAmenity);

router.get('/reports', admin.getReports);
router.patch('/reports/:id', validate(reportReviewSchema), admin.reviewReport);
router.get('/inquiries', admin.getAllInquiries);

export default router;
