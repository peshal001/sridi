import { Router } from 'express';
import * as inter from '../controllers/interactionController';
import { requireAuth, requireRole } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { inquirySchema, inquiryStatusSchema, messageSchema, reportSchema } from '../validators/schemas';

const router = Router();
router.use(requireAuth);

router.get('/favorites', inter.getFavorites);
router.post('/favorites/:propertyId', inter.toggleFavorite);

router.post('/inquiries', requireRole('BUYER'), validate(inquirySchema), inter.createInquiry);
router.get('/inquiries', inter.getInquiries);
router.patch('/inquiries/:id/status', validate(inquiryStatusSchema), inter.updateInquiryStatus);

router.get('/conversations', inter.getConversations);
router.get('/conversations/:id/messages', inter.getConversationMessages);
router.post('/conversations/:id/messages', validate(messageSchema), inter.sendMessage);
router.post('/conversations/:id/read', inter.markConversationRead);

router.get('/notifications', inter.getNotifications);
router.patch('/notifications/read-all', inter.markAllNotificationsRead);
router.patch('/notifications/:id/read', inter.markNotificationRead);

router.post('/reports', validate(reportSchema), inter.createReport);
router.get('/reports/mine', inter.getMyReports);

router.get('/buyer/stats', inter.getBuyerStats);

export default router;
