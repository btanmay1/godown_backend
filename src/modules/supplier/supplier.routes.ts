import { Router } from 'express';
import { SupplierController } from './supplier.controller';
import { authenticateToken } from '../../middleware/auth';

const router = Router();
const controller = new SupplierController();

// Secure all supplier routes with JWT verification
router.use(authenticateToken as any);

router.get('/', controller.getAllSuppliers.bind(controller));
router.post('/', controller.createSupplier.bind(controller));
router.put('/:id', controller.updateSupplier.bind(controller));

export default router;
