import prisma from '../../config/database';
import { selectBatchForDispatch } from '../../utils/fefo';

export class ShopTransferService {
  /**
   * Transfers cartons of a product from a warehouse godown to the retail shop.
   * Leverages FEFO if a specific batchId is not provided.
   */
  async createShopTransfer(data: {
    skuId: string;
    godownId?: string;
    batchId?: string;
    cartonsTransferred: number;
    notes?: string;
    transferDate?: Date | string;
  }) {
    return await prisma.$transaction(async (tx) => {
      // 1. Fetch SKU metadata to calculate units per carton
      const sku = await tx.sku.findUnique({
        where: { id: data.skuId },
      });
      if (!sku) {
        throw new Error('SKU not found');
      }

      let allocations: { batchId: string; godownId: string; cartonsToUse: number }[] = [];

      // 2. Resolve batch allocations
      if (data.batchId) {
        const batch = await tx.inventoryBatch.findUnique({
          where: { id: data.batchId },
        });
        if (!batch) {
          throw new Error('Specified batch not found');
        }
        if (batch.cartonsRemaining < data.cartonsTransferred) {
          throw new Error(
            `Insufficient stock in batch. Available: ${batch.cartonsRemaining}, Requested: ${data.cartonsTransferred}`
          );
        }
        allocations.push({
          batchId: batch.id,
          godownId: batch.godownId,
          cartonsToUse: data.cartonsTransferred,
        });
      } else {
        if (!data.godownId) {
          throw new Error('godownId or batchId must be provided to allocate transfer stock');
        }
        const fefoAllocations = await selectBatchForDispatch(data.skuId, data.godownId, data.cartonsTransferred);
        allocations = fefoAllocations.map((a) => ({
          batchId: a.batchId,
          godownId: data.godownId!,
          cartonsToUse: a.cartonsToUse,
        }));
      }

      const transfers = [];
      const unitsPerCarton = sku.unitsPerCarton;

      for (const allocation of allocations) {
        const unitsAdded = allocation.cartonsToUse * unitsPerCarton;

        // 3. Create the ShopTransfer record
        const transfer = await tx.shopTransfer.create({
          data: {
            skuId: data.skuId,
            batchId: allocation.batchId,
            cartonsTransferred: allocation.cartonsToUse,
            unitsAdded,
            transferDate: data.transferDate ? new Date(data.transferDate) : new Date(),
            notes: data.notes || null,
          },
        });

        // 4. Decrement cartonsRemaining in the inventory batch
        await tx.inventoryBatch.update({
          where: { id: allocation.batchId },
          data: {
            cartonsRemaining: {
              decrement: allocation.cartonsToUse,
            },
          },
        });

        // 5. Increment currentUnits in ShopInventory
        await tx.shopInventory.upsert({
          where: { skuId: data.skuId },
          create: {
            skuId: data.skuId,
            currentUnits: unitsAdded,
            lastUpdated: new Date(),
          },
          update: {
            currentUnits: {
              increment: unitsAdded,
            },
            lastUpdated: new Date(),
          },
        });

        // 6. Log transaction to the Inventory Ledger
        await tx.inventoryLedger.create({
          data: {
            skuId: data.skuId,
            godownId: allocation.godownId,
            batchId: allocation.batchId,
            transactionType: 'SHOP_TRANSFER',
            quantity: allocation.cartonsToUse,
            unitType: 'CARTONS',
            referenceId: transfer.id,
            notes: data.notes || `Stock transfer of ${allocation.cartonsToUse} cartons to retail shop`,
          },
        });

        transfers.push(transfer);
      }

      return transfers;
    });
  }

  /**
   * Retrieves current shop stock status for all items with last reconciliation/transfer logs.
   */
  async getShopInventory() {
    const shopItems = await prisma.shopInventory.findMany({
      include: {
        sku: {
          include: {
            reconciliations: {
              orderBy: { reconciliationDate: 'desc' },
              take: 1,
            },
            shopTransfers: {
              orderBy: { transferDate: 'desc' },
              take: 1,
            },
          },
        },
      },
      orderBy: { sku: { name: 'asc' } },
    });

    return shopItems.map((item) => {
      const lastReconciliation = item.sku.reconciliations[0] || null;
      const lastTransfer = item.sku.shopTransfers[0] || null;

      return {
        skuId: item.skuId,
        skuName: item.sku.name,
        brand: item.sku.brand,
        category: item.sku.category,
        currentUnits: item.currentUnits,
        lastUpdated: item.lastUpdated,
        lastReconciliationDate: lastReconciliation ? lastReconciliation.reconciliationDate : null,
        lastTransferDate: lastTransfer ? lastTransfer.transferDate : null,
        lastTransferQuantity: lastTransfer ? lastTransfer.cartonsTransferred : null,
      };
    });
  }

  /**
   * Records a physical stock count reconciliation, aligning shop database units to counted units
   * and logging the computed discrepancy/sales delta.
   */
  async createReconciliation(data: {
    skuId: string;
    countedUnits: number;
    notes?: string;
  }) {
    return await prisma.$transaction(async (tx) => {
      const shopInventory = await tx.shopInventory.findUnique({
        where: { skuId: data.skuId },
      });

      if (!shopInventory) {
        throw new Error(`Shop inventory record not found for SKU: ${data.skuId}`);
      }

      const expectedUnits = shopInventory.currentUnits;
      const estimatedSales = expectedUnits - data.countedUnits;

      // 1. Create Reconciliation log
      const reconciliation = await tx.shopReconciliation.create({
        data: {
          skuId: data.skuId,
          countedUnits: data.countedUnits,
          expectedUnits,
          estimatedSales,
          notes: data.notes || null,
        },
      });

      // 2. Reset actual counted units in ShopInventory
      await tx.shopInventory.update({
        where: { skuId: data.skuId },
        data: {
          currentUnits: data.countedUnits,
          lastUpdated: new Date(),
        },
      });

      return reconciliation;
    });
  }

  /**
   * Lists all transfer records.
   */
  async getShopTransfers() {
    return await prisma.shopTransfer.findMany({
      include: {
        sku: { select: { name: true } },
        batch: { select: { batchNumber: true } },
      },
      orderBy: { transferDate: 'desc' },
    });
  }
}
