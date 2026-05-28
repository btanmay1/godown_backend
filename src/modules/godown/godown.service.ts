import prisma from '../../config/database';
import { calculateGodownUtilization } from '../../utils/godownCapacity';

interface GodownPayload {
  name: string;
  length: number;
  width: number;
  height: number;
  efficiencyFactor?: number;
  passageVolume?: number;
}

export class GodownService {
  async getAllGodowns() {
    const godowns = await prisma.godown.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' },
    });

    const rows = await Promise.all(
      godowns.map(async (godown) => {
        const utilization = await calculateGodownUtilization(godown.id);
        return {
          ...godown,
          utilizationPercent: utilization.utilizationPercent,
          occupiedVolume: utilization.occupiedVolume,
          freeVolume: utilization.freeVolume,
          totalCartons: utilization.totalCartons,
        };
      })
    );

    return rows;
  }

  async createGodown(data: GodownPayload) {
    return prisma.godown.create({
      data: {
        name: data.name,
        length: data.length,
        width: data.width,
        height: data.height,
        efficiencyFactor: data.efficiencyFactor ?? 0.7,
        passageVolume: data.passageVolume ?? 0,
      },
    });
  }

  async updateGodown(id: string, data: Partial<GodownPayload>) {
    const existing = await prisma.godown.findUnique({ where: { id } });
    if (!existing) {
      throw new Error('Godown not found');
    }

    return prisma.godown.update({
      where: { id },
      data: {
        name: data.name,
        length: data.length,
        width: data.width,
        height: data.height,
        efficiencyFactor: data.efficiencyFactor,
        passageVolume: data.passageVolume,
      },
    });
  }

  async getGodownUtilization(id: string) {
    const [godown, utilization, batches] = await Promise.all([
      prisma.godown.findUnique({ where: { id } }),
      calculateGodownUtilization(id),
      prisma.inventoryBatch.findMany({
        where: { godownId: id, isActive: true, cartonsRemaining: { gt: 0 } },
        select: {
          id: true,
          batchNumber: true,
          cartonsRemaining: true,
          purchasePrice: true,
          receivedDate: true,
          expiryDate: true,
          sku: {
            select: {
              id: true,
              name: true,
              brand: true,
              category: true,
              cartonLength: true,
              cartonWidth: true,
              cartonHeight: true,
            },
          },
        },
      }),
    ]);

    if (!godown) {
      throw new Error('Godown not found');
    }

    const groupedBySku = new Map<
      string,
      {
        skuId: string;
        skuName: string;
        brand: string;
        category: string;
        cartons: number;
        value: number;
        occupiedVolume: number;
        batches: Array<{
          batchId: string;
          batchNumber: string;
          cartons: number;
          purchasePrice: number;
          receivedDate: Date;
          expiryDate: Date;
          value: number;
          occupiedVolume: number;
        }>;
      }
    >();

    for (const row of batches) {
      const cartonVolume =
        Number(row.sku.cartonLength) * Number(row.sku.cartonWidth) * Number(row.sku.cartonHeight);
      const value = row.cartonsRemaining * Number(row.purchasePrice);
      const occupiedVolume = row.cartonsRemaining * cartonVolume;
      const existing = groupedBySku.get(row.sku.id);

      if (existing) {
        existing.cartons += row.cartonsRemaining;
        existing.value += value;
        existing.occupiedVolume += occupiedVolume;
        existing.batches.push({
          batchId: row.id,
          batchNumber: row.batchNumber,
          cartons: row.cartonsRemaining,
          purchasePrice: Number(row.purchasePrice),
          receivedDate: row.receivedDate,
          expiryDate: row.expiryDate,
          value: Number(value.toFixed(2)),
          occupiedVolume: Number(occupiedVolume.toFixed(3)),
        });
      } else {
        groupedBySku.set(row.sku.id, {
          skuId: row.sku.id,
          skuName: row.sku.name,
          brand: row.sku.brand,
          category: row.sku.category,
          cartons: row.cartonsRemaining,
          value,
          occupiedVolume,
          batches: [
            {
              batchId: row.id,
              batchNumber: row.batchNumber,
              cartons: row.cartonsRemaining,
              purchasePrice: Number(row.purchasePrice),
              receivedDate: row.receivedDate,
              expiryDate: row.expiryDate,
              value: Number(value.toFixed(2)),
              occupiedVolume: Number(occupiedVolume.toFixed(3)),
            },
          ],
        });
      }
    }

    return {
      godown: {
        id: godown.id,
        name: godown.name,
        length: Number(godown.length),
        width: Number(godown.width),
        height: Number(godown.height),
        efficiencyFactor: Number(godown.efficiencyFactor),
        passageVolume: Number(godown.passageVolume),
      },
      utilization,
      storageBreakdown: Array.from(groupedBySku.values())
        .map((row) => ({
          ...row,
          value: Number(row.value.toFixed(2)),
          occupiedVolume: Number(row.occupiedVolume.toFixed(3)),
        }))
        .sort((a, b) => b.occupiedVolume - a.occupiedVolume),
    };
  }
}
