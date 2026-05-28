import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticateToken } from '../../middleware/auth';
import { AnalyticsService } from './analytics.service';

const router = Router();
const service = new AnalyticsService();

const monthYearSchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(3000),
});

router.use(authenticateToken as any);

router.get('/monthly-sales', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { month, year } = monthYearSchema.parse(req.query);
    const data = await service.getMonthlySales(month, year);
    return res.status(200).json({ data });
  } catch (error) {
    return next(error);
  }
});

router.get('/monthly-profit', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { month, year } = monthYearSchema.parse(req.query);
    const data = await service.getMonthlyProfit(month, year);
    return res.status(200).json({ data });
  } catch (error) {
    return next(error);
  }
});

router.get('/fast-slow-moving', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await service.getFastSlowMoving();
    return res.status(200).json({ data });
  } catch (error) {
    return next(error);
  }
});

router.get('/dead-stock', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await service.getDeadStock();
    return res.status(200).json({ data });
  } catch (error) {
    return next(error);
  }
});

router.get('/stock-ageing', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await service.getStockAgeing();
    return res.status(200).json({ data });
  } catch (error) {
    return next(error);
  }
});

router.get('/expiry-loss-report', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const querySchema = z
      .object({
        month: z.coerce.number().int().min(1).max(12).optional(),
        year: z.coerce.number().int().min(2000).max(3000).optional(),
      })
      .superRefine((values, ctx) => {
        if ((values.month && !values.year) || (!values.month && values.year)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'month and year must be provided together',
          });
        }
      });

    const { month, year } = querySchema.parse(req.query);
    const data = await service.getExpiryLossReport(month, year);
    return res.status(200).json({ data });
  } catch (error) {
    return next(error);
  }
});

router.get('/category-performance', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { month, year } = monthYearSchema.parse(req.query);
    const data = await service.getCategoryPerformance(month, year);
    return res.status(200).json({ data });
  } catch (error) {
    return next(error);
  }
});

router.get('/refill-frequency', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { month, year } = monthYearSchema.parse(req.query);
    const data = await service.getRefillFrequency(month, year);
    return res.status(200).json({ data });
  } catch (error) {
    return next(error);
  }
});

router.get('/godown-space-efficiency', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await service.getGodownSpaceEfficiency();
    return res.status(200).json({ data });
  } catch (error) {
    return next(error);
  }
});

export default router;
