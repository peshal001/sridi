import { Router } from 'express';
import * as auth from '../controllers/authController';
import * as users from '../controllers/userController';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { authRateLimiter } from '../middleware/security';
import { uploadAvatarHandler } from '../middleware/upload';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  profileUpdateSchema,
  registerSchema,
  resetPasswordSchema,
} from '../validators/schemas';

const router = Router();

router.post('/register', authRateLimiter, validate(registerSchema), auth.register);
router.post('/login', authRateLimiter, validate(loginSchema), auth.login);
router.post('/refresh', auth.refresh);
router.post('/logout', auth.logout);
router.post('/forgot-password', authRateLimiter, validate(forgotPasswordSchema), auth.forgotPassword);
router.post('/reset-password', authRateLimiter, validate(resetPasswordSchema), auth.reset);
router.get('/me', requireAuth, auth.me);
router.get('/profile', requireAuth, users.getMyProfile);
router.patch('/profile', requireAuth, validate(profileUpdateSchema), users.updateMyProfile);
router.post('/profile/avatar', requireAuth, uploadAvatarHandler, users.uploadMyAvatar);
router.delete('/profile/avatar', requireAuth, users.removeMyAvatar);
router.patch('/change-password', requireAuth, validate(changePasswordSchema), auth.changeOwnPassword);

export default router;
