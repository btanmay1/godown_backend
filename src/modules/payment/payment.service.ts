import prisma from '../../config/database';

export class PaymentService {
  /**
   * Records a payment transaction from a buyer.
   * If a dispatchId is supplied, updates the amountPaid on the associated dispatch.
   */
  async recordPayment(data: {
    buyerId: string;
    dispatchId?: string;
    amount: number;
    paymentMode: string;
    paymentDate?: Date | string;
    notes?: string;
  }) {
    return await prisma.$transaction(async (tx) => {
      // 1. Verify Buyer exists
      const buyer = await tx.buyer.findUnique({
        where: { id: data.buyerId },
      });
      if (!buyer) {
        throw new Error('Buyer not found');
      }

      // 2. Create the Payment entry
      const payment = await tx.payment.create({
        data: {
          buyerId: data.buyerId,
          dispatchId: data.dispatchId || null,
          amount: data.amount,
          paymentMode: data.paymentMode,
          paymentDate: data.paymentDate ? new Date(data.paymentDate) : new Date(),
          notes: data.notes || null,
        },
      });

      // 3. Update WholesaleDispatch status if linked
      if (data.dispatchId) {
        const dispatch = await tx.wholesaleDispatch.findUnique({
          where: { id: data.dispatchId },
        });

        if (!dispatch) {
          throw new Error('Associated wholesale dispatch record not found');
        }

        const currentPaid = Number(dispatch.amountPaid);
        const totalAmount = Number(dispatch.totalAmount);
        const newPaid = currentPaid + data.amount;

        if (newPaid > totalAmount) {
          throw new Error(
            `Payment of ${data.amount} exceeds the remaining dispatch balance of ${totalAmount - currentPaid}`
          );
        }

        await tx.wholesaleDispatch.update({
          where: { id: data.dispatchId },
          data: {
            amountPaid: newPaid,
          },
        });
      }

      return payment;
    });
  }

  /**
   * Retrieves all payments recorded for a buyer.
   */
  async getPaymentsByBuyer(buyerId: string) {
    const buyer = await prisma.buyer.findUnique({
      where: { id: buyerId },
    });
    if (!buyer) {
      throw new Error('Buyer not found');
    }

    return await prisma.payment.findMany({
      where: { buyerId },
      include: {
        dispatch: {
          select: {
            id: true,
            totalAmount: true,
            cartonsDispatched: true,
          },
        },
      },
      orderBy: { paymentDate: 'desc' },
    });
  }
}
