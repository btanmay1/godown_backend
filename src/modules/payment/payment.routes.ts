import { Router } from 'express';
import { PaymentController } from './payment.controller';
import { authenticateToken } from '../../middleware/auth';

const router = Router();
const controller = new PaymentController();

// Secure all payment routes with JWT verification
router.use(authenticateToken as any);

router.post('/', controller.recordPayment.bind(controller));
router.get('/buyer/:buyerId', controller.getPaymentsByBuyer.bind(controller));

export default router;
