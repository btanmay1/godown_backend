import prisma from '../../config/database';

export class ExpiryService {
  /**
   * Identifies soon-to-expire batches and groups them by urgency buckets.
   */
  async getExpiryAlerts(daysThreshold: number = 90) {
    const today = new Date();
    const thresholdDate = new Date();
    thresholdDate.setDate(today.getDate() + daysThreshold);

    const batches = await prisma.inventoryBatch.findMany({
      where: {
        isActive: true,
        cartonsRemaining: { gt: 0 },
        expiryDate: {
          gt: today,
          lte: thresholdDate,
        },
      },
      include: {
        sku: { select: { name: true, brand: true } },
        godown: { select: { name: true } },
      },
      orderBy: {
        expiryDate: 'asc',
      },
    });

    const alerts = batches.map((batch) => {
      // Math.ceil converts partial days into full remaining days
      const daysUntilExpiry = Math.ceil(
        (batch.expiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
      );
      const valueAtRisk = batch.cartonsRemaining * Number(batch.purchasePrice);

      return {
        batchId: batch.id,
        batchNumber: batch.batchNumber,
        skuId: batch.skuId,
        skuName: batch.sku.name,
        brand: batch.sku.brand,
        godownName: batch.godown.name,
        expiryDate: batch.expiryDate,
        daysUntilExpiry,
        cartonsRemaining: batch.cartonsRemaining,
        purchasePrice: Number(batch.purchasePrice),
        valueAtRisk,
      };
    });

    // Bucket results by urgency levels
    return {
      critical7Days: alerts.filter((a) => a.daysUntilExpiry <= 7),
      urgent30Days: alerts.filter((a) => a.daysUntilExpiry > 7 && a.daysUntilExpiry <= 30),
      warning60Days: alerts.filter((a) => a.daysUntilExpiry > 30 && a.daysUntilExpiry <= 60),
      attention90Days: alerts.filter((a) => a.daysUntilExpiry > 60 && a.daysUntilExpiry <= daysThreshold),
    };
  }

  /**
   * Retrieves active batches that are already past their expiration date but still have remaining stock.
   */
  async getExpiredBatches() {
    const today = new Date();
    const batches = await prisma.inventoryBatch.findMany({
      where: {
        isActive: true,
        cartonsRemaining: { gt: 0 },
        expiryDate: {
          lt: today,
        },
      },
      include: {
        sku: { select: { name: true, brand: true } },
        godown: { select: { name: true } },
      },
      orderBy: { expiryDate: 'asc' },
    });

    return batches.map((batch) => {
      const lossValue = batch.cartonsRemaining * Number(batch.purchasePrice);
      return {
        batchId: batch.id,
        batchNumber: batch.batchNumber,
        skuId: batch.skuId,
        skuName: batch.sku.name,
        brand: batch.sku.brand,
        godownName: batch.godown.name,
        expiryDate: batch.expiryDate,
        cartonsRemaining: batch.cartonsRemaining,
        purchasePrice: Number(batch.purchasePrice),
        lossValue,
      };
    });
  }

  /**
   * Registers stock losses for expired batches, writing off warehouse volumes and updating ledger logs.
   */
  async markExpiryLoss(batchId: string, quantity: number, notes?: string) {
    return await prisma.$transaction(async (tx) => {
      const batch = await tx.inventoryBatch.findUnique({
        where: { id: batchId },
      });

      if (!batch) {
        throw new Error('Batch not found');
      }

      if (batch.cartonsRemaining < quantity) {
        throw new Error(
          `Cannot write off ${quantity} cartons. Only ${batch.cartonsRemaining} are remaining in this batch.`
        );
      }

      const purchasePrice = Number(batch.purchasePrice);
      const totalLoss = purchasePrice * quantity;

      // 1. Create the ExpiryLoss entry
      const loss = await tx.expiryLoss.create({
        data: {
          skuId: batch.skuId,
          batchId: batch.id,
          quantity,
          unitType: 'CARTONS',
          purchasePrice,
          totalLoss,
          notes: notes || 'Marked as expiry loss',
        },
      });

      // 2. Reduce the remaining stock of the batch
      await tx.inventoryBatch.update({
        where: { id: batchId },
        data: {
          cartonsRemaining: {
            decrement: quantity,
          },
        },
      });

      // 3. Log the loss transaction to the ledger
      await tx.inventoryLedger.create({
        data: {
          skuId: batch.skuId,
          godownId: batch.godownId,
          batchId: batch.id,
          transactionType: 'EXPIRED',
          quantity,
          unitType: 'CARTONS',
          referenceId: loss.id,
          notes: notes || `Written off expired stock: ${quantity} cartons`,
        },
      });

      return loss;
    });
  }
}
