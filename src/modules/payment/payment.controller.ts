import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { PaymentService } from './payment.service';

const paymentService = new PaymentService();

export const paymentSchema = z.object({
  buyerId: z.string().uuid('buyerId must be a valid UUID'),
  dispatchId: z.string().uuid('dispatchId must be a valid UUID').optional(),
  amount: z.number().positive('Payment amount must be positive'),
  paymentMode: z.enum(['cash', 'upi', 'bank_transfer', 'cheque']),
  paymentDate: z.string().optional(),
  notes: z.string().optional(),
});

export class PaymentController {
  /**
   * POST /api/payments
   */
  async recordPayment(req: Request, res: Response, next: NextFunction) {
    try {
      const parsedBody = paymentSchema.parse(req.body);
      const result = await paymentService.recordPayment(parsedBody);
      return res.status(201).json({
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
   * GET /api/payments/buyer/:buyerId
   */
  async getPaymentsByBuyer(req: Request, res: Response, next: NextFunction) {
    try {
      const { buyerId } = req.params;
      const result = await paymentService.getPaymentsByBuyer(buyerId);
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
