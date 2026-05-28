import { Router } from 'express';
import { ExpiryController } from './expiry.controller';
import { authenticateToken } from '../../middleware/auth';

const router = Router();
const controller = new ExpiryController();

// Secure all expiry routes with JWT verification
router.use(authenticateToken as any);

router.get('/alerts', controller.getExpiryAlerts.bind(controller));
router.get('/expired', controller.getExpiredBatches.bind(controller));
router.post('/mark-loss', controller.markExpiryLoss.bind(controller));

export default router;
