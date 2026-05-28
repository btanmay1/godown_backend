import { Router } from 'express';
import { DispatchController } from './dispatch.controller';
import { authenticateToken } from '../../middleware/auth';

const router = Router();
const controller = new DispatchController();

// Secure all dispatch routes with JWT verification
router.use(authenticateToken as any);

router.post('/', controller.createDispatch.bind(controller));
router.get('/', controller.getDispatches.bind(controller));
router.get('/:id', controller.getDispatchById.bind(controller));

export default router;
