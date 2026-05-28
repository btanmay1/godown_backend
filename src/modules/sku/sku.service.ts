import prisma from '../../config/database';
import { Prisma } from '@prisma/client';

export class SkuService {
  /**
   * Retrieves all SKUs matching the provided filters.
   * Includes calculated stock volume and nearest expiry metrics.
   */
  async getAllSkus(filters: {
    search?: string;
    category?: string;
    brand?: string;
    isActive?: boolean | string;
  }) {
    const where: Prisma.SkuWhereInput = {};

    // Filter by active status (default to active-only if not specified)
    if (filters.isActive !== undefined) {
      where.isActive = filters.isActive === 'true' || filters.isActive === true;
    }

    if (filters.category) {
      where.category = filters.category;
    }

    if (filters.brand) {
      where.brand = filters.brand;
    }

    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { brand: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    const skus = await prisma.sku.findMany({
      where,
      include: {
        batches: {
          where: {
            isActive: true,
            cartonsRemaining: { gt: 0 },
          },
          orderBy: {
            expiryDate: 'asc',
          },
        },
      },
      orderBy: {
        name: 'asc',
      },
    });

    return skus.map((sku) => {
      const totalStock = sku.batches.reduce((sum, b) => sum + b.cartonsRemaining, 0);
      const nearestExpiry = sku.batches.length > 0 ? sku.batches[0].expiryDate : null;

      // Omit detailed batch entities for this general summary route
      const { batches, ...skuData } = sku;
      return {
        ...skuData,
        totalStock,
        nearestExpiry,
      };
    });
  }

  /**
   * Retrieves a single SKU along with detailed batch information, 
   * inventory per-godown mapping, and current shop stock levels.
   */
  async getSkuById(id: string) {
    const sku = await prisma.sku.findUnique({
      where: { id },
      include: {
        batches: {
          where: { isActive: true },
          include: {
            godown: true,
          },
          orderBy: {
            expiryDate: 'asc',
          },
        },
        shopInventory: true,
      },
    });

    if (!sku) {
      throw new Error('SKU not found');
    }

    // Map remaining cartons per godown
    const stockPerGodownMap: Record<
      string,
      { godownId: string; godownName: string; cartonsRemaining: number }
    > = {};

    sku.batches.forEach((batch) => {
      if (batch.cartonsRemaining > 0) {
        if (!stockPerGodownMap[batch.godownId]) {
          stockPerGodownMap[batch.godownId] = {
            godownId: batch.godownId,
            godownName: batch.godown.name,
            cartonsRemaining: 0,
          };
        }
        stockPerGodownMap[batch.godownId].cartonsRemaining += batch.cartonsRemaining;
      }
    });

    const stockPerGodown = Object.values(stockPerGodownMap);

    return {
      ...sku,
      stockPerGodown,
      shopInventory: sku.shopInventory ? sku.shopInventory.currentUnits : 0,
    };
  }

  /**
   * Creates a new SKU in the database and initializes its associated shop stock tracker.
   */
  async createSku(data: any) {
    return await prisma.$transaction(async (tx) => {
      const sku = await tx.sku.create({
        data,
      });

      // Ensure a shop stock row exists for the newly added item
      await tx.shopInventory.create({
        data: {
          skuId: sku.id,
          currentUnits: 0,
        },
      });

      return sku;
    });
  }

  /**
   * Updates an existing SKU's product details.
   */
  async updateSku(id: string, data: any) {
    // Check if exists
    const existing = await prisma.sku.findUnique({ where: { id } });
    if (!existing) {
      throw new Error('SKU not found');
    }

    return await prisma.sku.update({
      where: { id },
      data,
    });
  }

  /**
   * Performs a soft delete by marking the SKU as inactive.
   */
  async deleteSku(id: string) {
    const existing = await prisma.sku.findUnique({ where: { id } });
    if (!existing) {
      throw new Error('SKU not found');
    }

    return await prisma.sku.update({
      where: { id },
      data: { isActive: false },
    });
  }
}
