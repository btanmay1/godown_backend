import { Router } from 'express';
import { ShopTransferController } from './shopTransfer.controller';
import { authenticateToken } from '../../middleware/auth';

const router = Router();
const controller = new ShopTransferController();

// Secure all shop transfer routes with JWT verification
router.use(authenticateToken as any);

router.post('/', controller.createShopTransfer.bind(controller));
router.get('/', controller.getShopTransfers.bind(controller));
router.get('/inventory', controller.getShopInventory.bind(controller));
router.post('/reconciliation', controller.createReconciliation.bind(controller));

export default router;
