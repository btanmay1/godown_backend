import { Router } from 'express';
import { InventoryController } from './inventory.controller';
import { authenticateToken } from '../../middleware/auth';

const router = Router();
const controller = new InventoryController();

// Secure all inventory routes with JWT verification
router.use(authenticateToken as any);

router.post('/inward', controller.createInward.bind(controller));
router.get('/stock', controller.getCurrentStock.bind(controller));
router.get('/batches', controller.getAllBatches.bind(controller));
router.get('/ledger', controller.getInventoryLedger.bind(controller));
router.post('/adjustment', controller.createAdjustment.bind(controller));

export default router;
