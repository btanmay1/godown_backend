import { Router } from 'express';
import { SkuController } from './sku.controller';
import { authenticateToken } from '../../middleware/auth';

const router = Router();
const controller = new SkuController();

// Public routes for product querying
router.get('/', controller.getAllSkus.bind(controller));
router.get('/:id', controller.getSkuById.bind(controller));

// Protected routes for product lifecycle management
router.post('/', authenticateToken as any, controller.createSku.bind(controller));
router.put('/:id', authenticateToken as any, controller.updateSku.bind(controller));
router.delete('/:id', authenticateToken as any, controller.deleteSku.bind(controller));

export default router;
