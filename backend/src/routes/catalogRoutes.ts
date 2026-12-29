import { Router } from 'express';
import * as props from '../controllers/propertyController';
import * as admin from '../controllers/adminController';
import { optionalAuth } from '../middleware/auth';

import { validate } from '../middleware/validate';
import { propertyQuerySchema } from '../validators/schemas';

const router = Router();

router.get('/properties', optionalAuth, validate(propertyQuerySchema, 'query'), props.listPublicProperties);
router.get('/properties/featured', props.getFeaturedProperties);
router.get('/properties/recent', props.getRecentProperties);
router.get('/properties/locations', props.getPublicLocations);
router.get('/categories', optionalAuth, admin.getCategories);
router.get('/amenities', optionalAuth, admin.getAmenities);
router.get('/settings/public', admin.getPublicSettings);

export default router;
