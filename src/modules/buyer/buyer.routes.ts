import { Router } from 'express';
import { BuyerController } from './buyer.controller';
import { authenticateToken } from '../../middleware/auth';

const router = Router();
const controller = new BuyerController();

// Secure all buyer routes with JWT verification
router.use(authenticateToken as any);

router.get('/', controller.getAllBuyers.bind(controller));
router.post('/', controller.createBuyer.bind(controller));
router.put('/:id', controller.updateBuyer.bind(controller));
router.get('/:id/ledger', controller.getBuyerLedger.bind(controller));
router.get('/:id/outstanding', controller.getBuyerOutstanding.bind(controller));

export default router;
