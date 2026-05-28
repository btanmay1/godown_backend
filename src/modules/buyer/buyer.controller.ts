import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BuyerService } from './buyer.service';

const buyerService = new BuyerService();

export const buyerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters long'),
  phone: z.string().min(10, 'Phone must be at least 10 digits'),
  address: z.string().optional(),
  gstNumber: z.string().optional(),
  creditLimit: z.number().min(0, 'Credit limit must be positive or zero').default(0),
});

export const updateBuyerSchema = buyerSchema.partial();

export class BuyerController {
  /**
   * GET /api/buyers
   */
  async getAllBuyers(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await buyerService.getAllBuyers();
      return res.status(200).json({
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * POST /api/buyers
   */
  async createBuyer(req: Request, res: Response, next: NextFunction) {
    try {
      const parsedBody = buyerSchema.parse(req.body);
      const result = await buyerService.createBuyer(parsedBody);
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
   * PUT /api/buyers/:id
   */
  async updateBuyer(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const parsedBody = updateBuyerSchema.parse(req.body);
      const result = await buyerService.updateBuyer(id, parsedBody);
      return res.status(200).json({
        data: result,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return next(error);
      }
      if (error.message === 'Buyer not found') {
        return res.status(404).json({ error: error.message });
      }
      return next(error);
    }
  }

  /**
   * GET /api/buyers/:id/ledger
   */
  async getBuyerLedger(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const result = await buyerService.getBuyerLedger(id);
      return res.status(200).json({
        data: result,
      });
    } catch (error: any) {
      if (error.message === 'Buyer not found') {
        return res.status(404).json({ error: error.message });
      }
      return next(error);
    }
  }

  /**
   * GET /api/buyers/:id/outstanding
   */
  async getBuyerOutstanding(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const result = await buyerService.getBuyerOutstanding(id);
      return res.status(200).json({
        data: result,
      });
    } catch (error: any) {
      if (error.message === 'Buyer not found') {
        return res.status(404).json({ error: error.message });
      }
      return next(error);
    }
  }
}
