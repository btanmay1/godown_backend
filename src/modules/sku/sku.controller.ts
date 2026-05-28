import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { SkuService } from './sku.service';

const skuService = new SkuService();

export const createSkuSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters long'),
  brand: z.string().min(1, 'Brand is required'),
  category: z.string().min(1, 'Category is required'),
  mrp: z.number().positive('MRP must be positive'),
  wholesalePrice: z.number().positive('Wholesale price must be positive'),
  retailPrice: z.number().positive('Retail price must be positive'),
  purchasePrice: z.number().positive('Purchase price must be positive'),
  cartonLength: z.number().positive('Carton length must be positive'),
  cartonWidth: z.number().positive('Carton width must be positive'),
  cartonHeight: z.number().positive('Carton height must be positive'),
  cartonWeight: z.number().positive('Carton weight must be positive'),
  unitsPerCarton: z.number().int().positive('Units per carton must be a positive integer'),
  unitType: z.string().default('packets'),
  minStockThreshold: z.number().int().default(10),
  shelfLifeDays: z.number().int().positive('Shelf life days must be a positive integer'),
});

export const updateSkuSchema = createSkuSchema.partial();

export class SkuController {
  /**
   * GET /api/skus
   */
  async getAllSkus(req: Request, res: Response, next: NextFunction) {
    try {
      const { search, category, brand, isActive } = req.query;
      const filters = {
        search: search as string,
        category: category as string,
        brand: brand as string,
        isActive: isActive as string,
      };

      const result = await skuService.getAllSkus(filters);
      return res.status(200).json({
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * GET /api/skus/:id
   */
  async getSkuById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const result = await skuService.getSkuById(id);
      return res.status(200).json({
        data: result,
      });
    } catch (error: any) {
      if (error.message === 'SKU not found') {
        return res.status(404).json({ error: error.message });
      }
      return next(error);
    }
  }

  /**
   * POST /api/skus
   */
  async createSku(req: Request, res: Response, next: NextFunction) {
    try {
      const parsedBody = createSkuSchema.parse(req.body);
      const result = await skuService.createSku(parsedBody);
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
   * PUT /api/skus/:id
   */
  async updateSku(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const parsedBody = updateSkuSchema.parse(req.body);
      const result = await skuService.updateSku(id, parsedBody);
      return res.status(200).json({
        data: result,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return next(error);
      }
      if (error.message === 'SKU not found') {
        return res.status(404).json({ error: error.message });
      }
      return next(error);
    }
  }

  /**
   * DELETE /api/skus/:id (soft delete)
   */
  async deleteSku(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      await skuService.deleteSku(id);
      return res.status(200).json({
        data: {
          message: 'SKU soft-deleted successfully',
        },
      });
    } catch (error: any) {
      if (error.message === 'SKU not found') {
        return res.status(404).json({ error: error.message });
      }
      return next(error);
    }
  }
}
