import prisma from '../../config/database';
import { Prisma } from '@prisma/client';
import { calculateGodownUtilization } from '../../utils/godownCapacity';

export class InventoryService {
  /**
   * Inwards a new stock batch (Goods Received Note).
   * Validates capacity constraints of the target godown before writing.
   */
  async createInward(data: {
    skuId: string;
    godownId: string;
    supplierId?: string;
    batchNumber: string;
    manufacturingDate: Date | string;
    expiryDate: Date | string;
    purchasePrice: number;
    cartonsReceived: number;
    invoiceNumber?: string;
    notes?: string;
  }) {
    return await prisma.$transaction(async (tx) => {
      // 1. Fetch SKU and Godown metadata
      const sku = await tx.sku.findUnique({
        where: { id: data.skuId },
      });
      if (!sku) {
        throw new Error('SKU not found');
      }

      // 2. Validate godown capacity space limit
      const capacity = await calculateGodownUtilization(data.godownId);
      const cartonVolume = Number(sku.cartonLength) * Number(sku.cartonWidth) * Number(sku.cartonHeight);
      const newBatchVolume = cartonVolume * data.cartonsReceived;

      if (capacity.freeVolume < newBatchVolume) {
        throw new Error(
          `Insufficient storage capacity in godown. Usable free space: ${capacity.freeVolume.toFixed(3)} m³, Required: ${newBatchVolume.toFixed(3)} m³`
        );
      }

      // 3. Create the InventoryBatch
      const batch = await tx.inventoryBatch.create({
        data: {
          skuId: data.skuId,
          godownId: data.godownId,
          supplierId: data.supplierId || null,
          batchNumber: data.batchNumber,
          manufacturingDate: new Date(data.manufacturingDate),
          expiryDate: new Date(data.expiryDate),
          purchasePrice: data.purchasePrice,
          cartonsReceived: data.cartonsReceived,
          cartonsRemaining: data.cartonsReceived,
          invoiceNumber: data.invoiceNumber || null,
        },
      });

      // 4. Create matching InventoryLedger record
      await tx.inventoryLedger.create({
        data: {
          skuId: data.skuId,
          godownId: data.godownId,
          batchId: batch.id,
          transactionType: 'INWARD',
          quantity: data.cartonsReceived,
          unitType: 'CARTONS',
          referenceId: data.invoiceNumber || data.batchNumber,
          notes: data.notes || 'Inward stock receipt',
        },
      });

      return batch;
    });
  }

  /**
   * Calculates overall stock levels across all SKUs, checking warehouses and shop locations.
   */
  async getCurrentStock() {
    const skus = await prisma.sku.findMany({
      where: { isActive: true },
      include: {
        batches: {
          where: {
            isActive: true,
            cartonsRemaining: { gt: 0 },
          },
        },
        shopInventory: true,
      },
      orderBy: { name: 'asc' },
    });

    return skus.map((sku) => {
      const godownStock = sku.batches.reduce((sum, b) => sum + b.cartonsRemaining, 0);
      const shopStock = sku.shopInventory ? sku.shopInventory.currentUnits : 0;
      
      const totalValue = sku.batches.reduce(
        (sum, b) => sum + b.cartonsRemaining * Number(b.purchasePrice),
        0
      );

      const expDates = sku.batches.map((b) => b.expiryDate.getTime());
      const nearestExpiry = expDates.length > 0 ? new Date(Math.min(...expDates)) : null;

      // Status classification based on threshold compared to total cartons
      const totalCartons = godownStock + shopStock / sku.unitsPerCarton;
      let status: 'ok' | 'low' | 'critical' = 'ok';

      if (totalCartons === 0 || totalCartons <= sku.minStockThreshold / 2) {
        status = 'critical';
      } else if (totalCartons <= sku.minStockThreshold) {
        status = 'low';
      }

      return {
        skuId: sku.id,
        skuName: sku.name,
        brand: sku.brand,
        category: sku.category,
        minStockThreshold: sku.minStockThreshold,
        godownStock,
        shopStock,
        totalValue,
        nearestExpiry,
        status,
      };
    });
  }

  /**
   * Retrieves active batches matching specific query criteria.
   */
  async getAllBatches(filters: {
    skuId?: string;
    godownId?: string;
    expiryBefore?: string | Date;
    isActive?: boolean | string;
  }) {
    const where: Prisma.InventoryBatchWhereInput = {};

    if (filters.skuId) {
      where.skuId = filters.skuId;
    }
    if (filters.godownId) {
      where.godownId = filters.godownId;
    }
    if (filters.isActive !== undefined) {
      where.isActive = filters.isActive === 'true' || filters.isActive === true;
    }
    if (filters.expiryBefore) {
      where.expiryDate = {
        lte: new Date(filters.expiryBefore),
      };
    }

    return await prisma.inventoryBatch.findMany({
      where,
      include: {
        sku: { select: { name: true, brand: true } },
        godown: { select: { name: true } },
      },
      orderBy: { expiryDate: 'asc' },
    });
  }

  /**
   * Retrieves full transaction logs with pagination.
   */
  async getInventoryLedger(filters: {
    skuId?: string;
    transactionType?: string;
    startDate?: string | Date;
    endDate?: string | Date;
    page?: number;
  }) {
    const where: Prisma.InventoryLedgerWhereInput = {};
    const page = filters.page || 1;
    const limit = 50;
    const skip = (page - 1) * limit;

    if (filters.skuId) {
      where.skuId = filters.skuId;
    }
    if (filters.transactionType) {
      where.transactionType = filters.transactionType;
    }
    if (filters.startDate || filters.endDate) {
      where.createdAt = {};
      if (filters.startDate) {
        where.createdAt.gte = new Date(filters.startDate);
      }
      if (filters.endDate) {
        where.createdAt.lte = new Date(filters.endDate);
      }
    }

    const [ledger, totalCount] = await prisma.$transaction([
      prisma.inventoryLedger.findMany({
        where,
        include: {
          sku: { select: { name: true } },
          godown: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.inventoryLedger.count({ where }),
    ]);

    return {
      records: ledger,
      pagination: {
        totalCount,
        page,
        totalPages: Math.ceil(totalCount / limit),
        limit,
      },
    };
  }

  /**
   * Adjusts stock values due to correction, damage, or expiration.
   */
  async createAdjustment(data: {
    skuId: string;
    batchId?: string | null;
    godownId: string;
    adjustmentType: string; // 'DAMAGED' | 'EXPIRED' | 'CORRECTION'
    quantity: number; // Positive/negative delta for correction, positive only for damage/expiry
    reason: string;
  }) {
    return await prisma.$transaction(async (tx) => {
      // 1. Create StockAdjustment entry
      const adjustment = await tx.stockAdjustment.create({
        data: {
          skuId: data.skuId,
          batchId: data.batchId || null,
          godownId: data.godownId,
          adjustmentType: data.adjustmentType,
          quantity: Math.abs(data.quantity),
          unitType: 'CARTONS',
          reason: data.reason,
        },
      });

      // 2. Adjust target batch if applicable
      if (data.batchId) {
        const batch = await tx.inventoryBatch.findUnique({
          where: { id: data.batchId },
        });

        if (!batch) {
          throw new Error('Batch not found');
        }

        let newCartonsRemaining = batch.cartonsRemaining;

        if (data.adjustmentType === 'DAMAGED' || data.adjustmentType === 'EXPIRED') {
          const qtyToReduce = Math.abs(data.quantity);
          if (batch.cartonsRemaining < qtyToReduce) {
            throw new Error(
              `Insufficient cartons in batch. Cannot reduce by ${qtyToReduce} (Available: ${batch.cartonsRemaining})`
            );
          }
          newCartonsRemaining -= qtyToReduce;

          // Record Outward Ledger Entry
          await tx.inventoryLedger.create({
            data: {
              skuId: data.skuId,
              godownId: data.godownId,
              batchId: data.batchId,
              transactionType: `ADJUSTMENT_${data.adjustmentType}`,
              quantity: qtyToReduce,
              unitType: 'CARTONS',
              referenceId: adjustment.id,
              notes: data.reason,
            },
          });

          // Record ExpiryLoss details if expired
          if (data.adjustmentType === 'EXPIRED') {
            const purchasePrice = Number(batch.purchasePrice);
            await tx.expiryLoss.create({
              data: {
                skuId: data.skuId,
                batchId: data.batchId,
                quantity: qtyToReduce,
                unitType: 'CARTONS',
                purchasePrice,
                totalLoss: purchasePrice * qtyToReduce,
                notes: data.reason,
              },
            });
          }
        } else if (data.adjustmentType === 'CORRECTION') {
          newCartonsRemaining += data.quantity;
          if (newCartonsRemaining < 0) {
            throw new Error(`Correction delta would drop batch cartons below zero (${newCartonsRemaining}).`);
          }

          // Record Correction Ledger Entry
          await tx.inventoryLedger.create({
            data: {
              skuId: data.skuId,
              godownId: data.godownId,
              batchId: data.batchId,
              transactionType: 'ADJUSTMENT_CORRECTION',
              quantity: Math.abs(data.quantity),
              unitType: 'CARTONS',
              referenceId: adjustment.id,
              notes: `${data.reason} (Delta: ${data.quantity})`,
            },
          });
        }

        // Apply updated cartons count
        await tx.inventoryBatch.update({
          where: { id: data.batchId },
          data: { cartonsRemaining: newCartonsRemaining },
        });
      }

      return adjustment;
    });
  }
}
