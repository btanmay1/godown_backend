import prisma from '../../config/database';

export interface LedgerEntry {
  type: 'DISPATCH' | 'PAYMENT';
  date: Date;
  amount: number;
  referenceId: string;
  notes?: string | null;
  runningBalance?: number;
}

export class BuyerService {
  /**
   * Retrieves all buyers with computed aggregates: total purchases, total payments,
   * current outstanding balance, and last purchase date.
   */
  async getAllBuyers() {
    const buyers = await prisma.buyer.findMany({
      include: {
        dispatches: {
          orderBy: { dispatchDate: 'desc' },
        },
        payments: true,
      },
      orderBy: { name: 'asc' },
    });

    return buyers.map((buyer) => {
      const totalPurchases = buyer.dispatches.reduce((sum, d) => sum + Number(d.totalAmount), 0);
      const totalPaid = buyer.payments.reduce((sum, p) => sum + Number(p.amount), 0);
      const outstanding = totalPurchases - totalPaid;
      const lastPurchaseDate = buyer.dispatches.length > 0 ? buyer.dispatches[0].dispatchDate : null;

      return {
        id: buyer.id,
        name: buyer.name,
        phone: buyer.phone,
        address: buyer.address,
        gstNumber: buyer.gstNumber,
        creditLimit: Number(buyer.creditLimit),
        isActive: buyer.isActive,
        createdAt: buyer.createdAt,
        updatedAt: buyer.updatedAt,
        totalPurchases,
        totalPaid,
        outstanding,
        lastPurchaseDate,
      };
    });
  }

  /**
   * Returns a chronological account log of dispatches (debit) and payments (credit),
   * maintaining a running ledger balance for the buyer.
   */
  async getBuyerLedger(buyerId: string): Promise<LedgerEntry[]> {
    const buyer = await prisma.buyer.findUnique({
      where: { id: buyerId },
    });
    if (!buyer) {
      throw new Error('Buyer not found');
    }

    const dispatches = await prisma.wholesaleDispatch.findMany({
      where: { buyerId },
      orderBy: { dispatchDate: 'asc' },
    });

    const payments = await prisma.payment.findMany({
      where: { buyerId },
      orderBy: { paymentDate: 'asc' },
    });

    const entries: LedgerEntry[] = [];

    dispatches.forEach((d) => {
      entries.push({
        type: 'DISPATCH',
        date: d.dispatchDate,
        amount: Number(d.totalAmount),
        referenceId: d.id,
        notes: d.notes,
      });
    });

    payments.forEach((p) => {
      entries.push({
        type: 'PAYMENT',
        date: p.paymentDate,
        amount: Number(p.amount),
        referenceId: p.id,
        notes: p.notes,
      });
    });

    // 1. Sort ascending to correctly calculate running balance from start to present
    entries.sort((a, b) => a.date.getTime() - b.date.getTime());

    let balance = 0;
    entries.forEach((entry) => {
      if (entry.type === 'DISPATCH') {
        balance += entry.amount; // Purchases add to debt
      } else {
        balance -= entry.amount; // Payments reduce debt
      }
      entry.runningBalance = Number(balance.toFixed(2));
    });

    // 2. Sort descending so latest transactions appear first for display
    entries.sort((a, b) => b.date.getTime() - a.date.getTime());

    return entries;
  }

  /**
   * Returns only the current net outstanding balance owed by a buyer.
   */
  async getBuyerOutstanding(buyerId: string) {
    const buyer = await prisma.buyer.findUnique({
      where: { id: buyerId },
      include: {
        dispatches: { select: { totalAmount: true } },
        payments: { select: { amount: true } },
      },
    });

    if (!buyer) {
      throw new Error('Buyer not found');
    }

    const totalPurchases = buyer.dispatches.reduce((sum, d) => sum + Number(d.totalAmount), 0);
    const totalPaid = buyer.payments.reduce((sum, p) => sum + Number(p.amount), 0);

    return {
      buyerId,
      buyerName: buyer.name,
      outstanding: Number((totalPurchases - totalPaid).toFixed(2)),
      creditLimit: Number(buyer.creditLimit),
    };
  }

  /**
   * Creates a new buyer profile.
   */
  async createBuyer(data: any) {
    return await prisma.buyer.create({
      data,
    });
  }

  /**
   * Updates an existing buyer profile.
   */
  async updateBuyer(id: string, data: any) {
    const existing = await prisma.buyer.findUnique({ where: { id } });
    if (!existing) {
      throw new Error('Buyer not found');
    }

    return await prisma.buyer.update({
      where: { id },
      data,
    });
  }
}
