import { Router, Request, Response, NextFunction } from 'express';
import { authenticateToken } from '../../middleware/auth';
import { DashboardService } from './dashboard.service';

const router = Router();
const service = new DashboardService();

router.use(authenticateToken as any);

router.get('/summary', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await service.getDashboardSummary();
    return res.status(200).json({ data });
  } catch (error) {
    return next(error);
  }
});

router.get('/charts', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await service.getDashboardCharts();
    return res.status(200).json({ data });
  } catch (error) {
    return next(error);
  }
});

export default router;
