import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { DispatchService } from './dispatch.service';

const dispatchService = new DispatchService();

export const dispatchSchema = z.object({
  buyerId: z.string().uuid('buyerId must be a valid UUID'),
  skuId: z.string().uuid('skuId must be a valid UUID'),
  godownId: z.string().uuid('godownId must be a valid UUID'),
  cartonsDispatched: z.number().int().positive('cartonsDispatched must be a positive integer'),
  sellingPrice: z.number().positive('sellingPrice must be positive'),
  amountPaid: z.number().min(0, 'amountPaid cannot be negative').default(0),
  dispatchDate: z.string().optional(),
  notes: z.string().optional(),
});

export class DispatchController {
  /**
   * POST /api/dispatches
   */
  async createDispatch(req: Request, res: Response, next: NextFunction) {
    try {
      const parsedBody = dispatchSchema.parse(req.body);
      const result = await dispatchService.createDispatch(parsedBody);
      return res.status(201).json({
        data: result,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return next(error);
      }
      return next(error);
    }
  }

  /**
   * GET /api/dispatches
   */
  async getDispatches(req: Request, res: Response, next: NextFunction) {
    try {
      const { buyerId, skuId, startDate, endDate, page } = req.query;
      const filters = {
        buyerId: buyerId as string,
        skuId: skuId as string,
        startDate: startDate as string,
        endDate: endDate as string,
        page: page ? parseInt(page as string, 10) : undefined,
      };

      const result = await dispatchService.getDispatches(filters);
      return res.status(200).json({
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * GET /api/dispatches/:id
   */
  async getDispatchById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const result = await dispatchService.getDispatchById(id);
      return res.status(200).json({
        data: result,
      });
    } catch (error: any) {
      if (error.message === 'Dispatch not found') {
        return res.status(404).json({ error: error.message });
      }
      return next(error);
    }
  }
}
