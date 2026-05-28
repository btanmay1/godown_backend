import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticateToken } from '../../middleware/auth';
import { GodownService } from './godown.service';

const router = Router();
const service = new GodownService();

const godownSchema = z.object({
  name: z.string().min(2),
  length: z.number().positive(),
  width: z.number().positive(),
  height: z.number().positive(),
  efficiencyFactor: z.number().min(0.1).max(1).default(0.7),
  passageVolume: z.number().min(0).default(0),
});

const updateGodownSchema = godownSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  'At least one field is required for update'
);

router.use(authenticateToken as any);

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await service.getAllGodowns();
    return res.status(200).json({ data });
  } catch (error) {
    return next(error);
  }
});

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const payload = godownSchema.parse(req.body);
    const data = await service.createGodown({
      name: payload.name,
      length: payload.length,
      width: payload.width,
      height: payload.height,
      efficiencyFactor: payload.efficiencyFactor,
      passageVolume: payload.passageVolume,
    });
    return res.status(201).json({ data });
  } catch (error) {
    return next(error);
  }
});

router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const payload = updateGodownSchema.parse(req.body);
    const data = await service.updateGodown(req.params.id, payload);
    return res.status(200).json({ data });
  } catch (error: any) {
    if (error.message === 'Godown not found') {
      return res.status(404).json({ error: error.message });
    }
    return next(error);
  }
});

router.get('/:id/utilization', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await service.getGodownUtilization(req.params.id);
    return res.status(200).json({ data });
  } catch (error: any) {
    if (error.message === 'Godown not found') {
      return res.status(404).json({ error: error.message });
    }
    return next(error);
  }
});

export default router;
