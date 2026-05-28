import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { ShopTransferService } from './shopTransfer.service';

const shopTransferService = new ShopTransferService();

export const createShopTransferSchema = z.object({
  skuId: z.string().uuid('skuId must be a valid UUID'),
  godownId: z.string().uuid('godownId must be a valid UUID').optional(),
  batchId: z.string().uuid('batchId must be a valid UUID').optional(),
  cartonsTransferred: z.number().int().positive('cartonsTransferred must be a positive integer'),
  notes: z.string().optional(),
}).refine(data => data.godownId || data.batchId, {
  message: 'Either godownId or batchId must be provided to locate stock source',
  path: ['godownId']
});

export const reconciliationSchema = z.object({
  skuId: z.string().uuid('skuId must be a valid UUID'),
  countedUnits: z.number().int().min(0, 'countedUnits cannot be negative'),
  notes: z.string().optional(),
});

export class ShopTransferController {
  /**
   * POST /api/shop-transfers
   */
  async createShopTransfer(req: Request, res: Response, next: NextFunction) {
    try {
      const parsedBody = createShopTransferSchema.parse(req.body);
      const result = await shopTransferService.createShopTransfer(parsedBody);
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
   * GET /api/shop-transfers
   */
  async getShopTransfers(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await shopTransferService.getShopTransfers();
      return res.status(200).json({
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * GET /api/shop-transfers/inventory
   */
  async getShopInventory(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await shopTransferService.getShopInventory();
      return res.status(200).json({
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * POST /api/shop-transfers/reconciliation
   */
  async createReconciliation(req: Request, res: Response, next: NextFunction) {
    try {
      const parsedBody = reconciliationSchema.parse(req.body);
      const result = await shopTransferService.createReconciliation(parsedBody);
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
}
