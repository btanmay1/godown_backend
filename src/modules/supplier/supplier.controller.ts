import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { SupplierService } from './supplier.service';

const supplierService = new SupplierService();

export const supplierSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters long'),
  phone: z.string().min(10, 'Phone must be at least 10 digits'),
  address: z.string().optional().nullable(),
  gstNumber: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
});

export const updateSupplierSchema = supplierSchema.partial();

export class SupplierController {
  /**
   * GET /api/suppliers
   */
  async getAllSuppliers(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await supplierService.getAllSuppliers();
      return res.status(200).json({
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * POST /api/suppliers
   */
  async createSupplier(req: Request, res: Response, next: NextFunction) {
    try {
      const parsedBody = supplierSchema.parse(req.body);
      const result = await supplierService.createSupplier(parsedBody);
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
   * PUT /api/suppliers/:id
   */
  async updateSupplier(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const parsedBody = updateSupplierSchema.parse(req.body);
      const result = await supplierService.updateSupplier(id, parsedBody);
      return res.status(200).json({
        data: result,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return next(error);
      }
      if (error.message === 'Supplier not found') {
        return res.status(404).json({ error: error.message });
      }
      return next(error);
    }
  }
}
