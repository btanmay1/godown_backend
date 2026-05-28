import prisma from '../../config/database';
import { selectBatchForDispatch } from '../../utils/fefo';

export class DispatchService {
  /**
   * Creates a wholesale dispatch record using FEFO logic to determine batches.
   * Decrements warehouse inventory, posts inward ledger transactions, and optionally handles payment logging.
   */
  async createDispatch(data: {
    buyerId: string;
    skuId: string;
    godownId: string;
    cartonsDispatched: number;
    sellingPrice: number;
    amountPaid: number;
    dispatchDate?: Date | string;
    notes?: string;
  }) {
    return await prisma.$transaction(async (tx) => {
      // 1. Resolve FEFO batch allocation
      const allocations = await selectBatchForDispatch(data.skuId, data.godownId, data.cartonsDispatched);

      const dispatches = [];
      let remainingPaid = data.amountPaid || 0;

      for (const allocation of allocations) {
        const totalAmount = allocation.cartonsToUse * data.sellingPrice;
        const subPaid = Math.min(remainingPaid, totalAmount);
        remainingPaid -= subPaid;

        // 2. Create the WholesaleDispatch record
        const dispatch = await tx.wholesaleDispatch.create({
          data: {
            buyerId: data.buyerId,
            skuId: data.skuId,
            batchId: allocation.batchId,
            cartonsDispatched: allocation.cartonsToUse,
            sellingPrice: data.sellingPrice,
            totalAmount: totalAmount,
            amountPaid: subPaid,
            dispatchDate: data.dispatchDate ? new Date(data.dispatchDate) : new Date(),
            notes: data.notes || null,
          },
          include: {
            buyer: { select: { name: true } },
            sku: { select: { name: true } },
            batch: { select: { batchNumber: true } },
          },
        });

        // 3. Decrement cartonsRemaining in the inventory batch
        await tx.inventoryBatch.update({
          where: { id: allocation.batchId },
          data: {
            cartonsRemaining: {
              decrement: allocation.cartonsToUse,
            },
          },
        });

        // 4. Create an Outward Inventory Ledger entry
        await tx.inventoryLedger.create({
          data: {
            skuId: data.skuId,
            godownId: data.godownId,
            batchId: allocation.batchId,
            transactionType: 'WHOLESALE_DISPATCH',
            quantity: allocation.cartonsToUse,
            unitType: 'CARTONS',
            referenceId: dispatch.id,
            notes: `Wholesale dispatch to ${dispatch.buyer.name} (Ref: ${dispatch.id})`,
          },
        });

        // 5. Log transaction payment if amount was paid
        if (subPaid > 0) {
          await tx.payment.create({
            data: {
              buyerId: data.buyerId,
              dispatchId: dispatch.id,
              amount: subPaid,
              paymentMode: 'cash',
              notes: `Auto-recorded payment for dispatch ${dispatch.id}`,
            },
          });
        }

        dispatches.push(dispatch);
      }

      return dispatches;
    });
  }

  /**
   * Retrieves all dispatches with filtering and pagination.
   */
  async getDispatches(filters: {
    buyerId?: string;
    skuId?: string;
    startDate?: string | Date;
    endDate?: string | Date;
    page?: number;
  }) {
    const where: any = {};
    const page = filters.page || 1;
    const limit = 50;
    const skip = (page - 1) * limit;

    if (filters.buyerId) {
      where.buyerId = filters.buyerId;
    }
    if (filters.skuId) {
      where.skuId = filters.skuId;
    }
    if (filters.startDate || filters.endDate) {
      where.dispatchDate = {};
      if (filters.startDate) {
        where.dispatchDate.gte = new Date(filters.startDate);
      }
      if (filters.endDate) {
        where.dispatchDate.lte = new Date(filters.endDate);
      }
    }

    const [records, totalCount] = await prisma.$transaction([
      prisma.wholesaleDispatch.findMany({
        where,
        include: {
          buyer: { select: { name: true } },
          sku: { select: { name: true } },
          batch: { select: { batchNumber: true, expiryDate: true } },
        },
        orderBy: { dispatchDate: 'desc' },
        skip,
        take: limit,
      }),
      prisma.wholesaleDispatch.count({ where }),
    ]);

    return {
      records,
      pagination: {
        totalCount,
        page,
        totalPages: Math.ceil(totalCount / limit),
        limit,
      },
    };
  }

  /**
   * Fetches single dispatch information by ID.
   */
  async getDispatchById(id: string) {
    const dispatch = await prisma.wholesaleDispatch.findUnique({
      where: { id },
      include: {
        buyer: true,
        sku: true,
        batch: true,
        payments: true,
      },
    });

    if (!dispatch) {
      throw new Error('Dispatch not found');
    }

    return dispatch;
  }
}
