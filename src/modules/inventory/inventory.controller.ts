import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { InventoryService } from './inventory.service';

const inventoryService = new InventoryService();

export const inwardSchema = z.object({
  skuId: z.string().uuid('skuId must be a valid UUID'),
  godownId: z.string().uuid('godownId must be a valid UUID'),
  supplierId: z.string().uuid('supplierId must be a valid UUID').optional(),
  batchNumber: z.string().min(1, 'batchNumber is required'),
  manufacturingDate: z.string().transform((str) => new Date(str)),
  expiryDate: z.string().transform((str) => new Date(str)),
  purchasePrice: z.number().positive('purchasePrice must be positive'),
  cartonsReceived: z.number().int().positive('cartonsReceived must be a positive integer'),
  invoiceNumber: z.string().optional(),
  notes: z.string().optional(),
});

export const adjustmentSchema = z.object({
  skuId: z.string().uuid('skuId must be a valid UUID'),
  batchId: z.string().uuid('batchId must be a valid UUID').nullable().optional(),
  godownId: z.string().uuid('godownId must be a valid UUID'),
  adjustmentType: z.enum(['DAMAGED', 'EXPIRED', 'CORRECTION']),
  quantity: z.number({ required_error: 'quantity is required' }),
  reason: z.string().min(2, 'Reason must be at least 2 characters'),
});

export class InventoryController {
  /**
   * POST /api/inventory/inward
   */
  async createInward(req: Request, res: Response, next: NextFunction) {
    try {
      const parsedBody = inwardSchema.parse(req.body);
      const result = await inventoryService.createInward(parsedBody);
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
   * GET /api/inventory/stock
   */
  async getCurrentStock(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await inventoryService.getCurrentStock();
      return res.status(200).json({
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * GET /api/inventory/batches
   */
  async getAllBatches(req: Request, res: Response, next: NextFunction) {
    try {
      const { skuId, godownId, expiryBefore, isActive } = req.query;
      const filters = {
        skuId: skuId as string,
        godownId: godownId as string,
        expiryBefore: expiryBefore as string,
        isActive: isActive as string,
      };

      const result = await inventoryService.getAllBatches(filters);
      return res.status(200).json({
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * GET /api/inventory/ledger
   */
  async getInventoryLedger(req: Request, res: Response, next: NextFunction) {
    try {
      const { skuId, transactionType, startDate, endDate, page } = req.query;
      const filters = {
        skuId: skuId as string,
        transactionType: transactionType as string,
        startDate: startDate as string,
        endDate: endDate as string,
        page: page ? parseInt(page as string, 10) : undefined,
      };

      const result = await inventoryService.getInventoryLedger(filters);
      return res.status(200).json({
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * POST /api/inventory/adjustment
   */
  async createAdjustment(req: Request, res: Response, next: NextFunction) {
    try {
      const parsedBody = adjustmentSchema.parse(req.body);
      const result = await inventoryService.createAdjustment(parsedBody);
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
