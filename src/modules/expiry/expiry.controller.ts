import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { ExpiryService } from './expiry.service';

const expiryService = new ExpiryService();

export const markLossSchema = z.object({
  batchId: z.string().uuid('batchId must be a valid UUID'),
  quantity: z.number().int().positive('Quantity must be a positive integer'),
  notes: z.string().optional(),
});

export class ExpiryController {
  /**
   * GET /api/expiry/alerts
   */
  async getExpiryAlerts(req: Request, res: Response, next: NextFunction) {
    try {
      const { days } = req.query;
      const threshold = days ? parseInt(days as string, 10) : undefined;
      const result = await expiryService.getExpiryAlerts(threshold);
      return res.status(200).json({
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * GET /api/expiry/expired
   */
  async getExpiredBatches(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await expiryService.getExpiredBatches();
      return res.status(200).json({
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * POST /api/expiry/mark-loss
   */
  async markExpiryLoss(req: Request, res: Response, next: NextFunction) {
    try {
      const parsedBody = markLossSchema.parse(req.body);
      const result = await expiryService.markExpiryLoss(
        parsedBody.batchId,
        parsedBody.quantity,
        parsedBody.notes
      );
      return res.status(201).json({
        data: result,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return next(error);
      }
      if (error.message === 'Batch not found') {
        return res.status(404).json({ error: error.message });
      }
      return next(error);
    }
  }
}
