import prisma from '../../config/database';
import { calculateGodownUtilization } from '../../utils/godownCapacity';

interface DashboardSummary {
  totalStockValue: number;
  totalGodownUtilization: number;
  totalPendingUdhar: number;
  expiryRiskValue: number;
  todayInward: {
    cartonsReceived: number;
    skusReceived: number;
  };
  todayOutward: {
    cartonsDispatched: number;
    revenue: number;
  };
  lowStockProducts: Array<{
    id: string;
    name: string;
    brand: string;
    currentStock: number;
    threshold: number;
    status: 'LOW' | 'CRITICAL';
  }>;
  expiringSoon: Array<{
    skuName: string;
    batchNumber: string;
    expiryDate: Date;
    daysLeft: number;
    cartons: number;
    valueAtRisk: number;
  }>;
  fastMovingProducts: Array<{
    skuName: string;
    brand: string;
    monthlySales: number;
    monthlyRevenue: number;
  }>;
  deadStockProducts: Array<{
    skuName: string;
    brand: string;
    lastSaleDate: Date | null;
    deadDays: number;
    currentStock: number;
    value: number;
  }>;
  deadStockValue: number;
  monthlySales: number;
  monthlyProfit: number;
}

interface DashboardCharts {
  salesTrend: Array<{ month: string; year: number; revenue: number; cartons: number }>;
  profitTrend: Array<{ month: string; year: number; profit: number; margin: number }>;
  categoryBreakdown: Array<{ category: string; revenue: number; percentage: number }>;
  godownUtilization: Array<{
    godownName: string;
    utilizationPercent: number;
    occupiedVolume: number;
    freeVolume: number;
  }>;
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function monthWindow(month: number, year: number): { start: Date; end: Date } {
  return {
    start: new Date(year, month - 1, 1, 0, 0, 0, 0),
    end: new Date(year, month, 1, 0, 0, 0, 0),
  };
}

function dayDiff(from: Date, to: Date): number {
  return Math.ceil((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

function safePercent(value: number, total: number): number {
  if (total <= 0) return 0;
  return Number(((value / total) * 100).toFixed(2));
}

export class DashboardService {
  async getDashboardSummary(): Promise<DashboardSummary> {
    const today = new Date();
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const startOfTomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 1);
    const ninetyDaysLater = new Date(today);
    ninetyDaysLater.setDate(ninetyDaysLater.getDate() + 90);
    const ninetyDaysAgo = new Date(today);
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    const [
      activeBatches,
      godowns,
      pendingUdharAgg,
      todayInwardAgg,
      todayInwardSkuDistinct,
      todayOutwardAgg,
      lowStockSkus,
      expiringBatchRows,
      monthlyDispatches,
      allSkus,
      recentDispatchSkuIds,
    ] = await prisma.$transaction([
      prisma.inventoryBatch.findMany({
        where: { isActive: true, cartonsRemaining: { gt: 0 } },
        select: {
          skuId: true,
          batchNumber: true,
          expiryDate: true,
          cartonsRemaining: true,
          purchasePrice: true,
          receivedDate: true,
          sku: {
            select: {
              id: true,
              name: true,
              brand: true,
              minStockThreshold: true,
            },
          },
        },
      }),
      prisma.godown.findMany({
        where: { isActive: true },
        select: { id: true, name: true },
      }),
      prisma.wholesaleDispatch.aggregate({
        _sum: { totalAmount: true, amountPaid: true },
      }),
      prisma.inventoryBatch.aggregate({
        where: { receivedDate: { gte: startOfToday, lt: startOfTomorrow } },
        _sum: { cartonsReceived: true },
      }),
      prisma.inventoryBatch.findMany({
        where: { receivedDate: { gte: startOfToday, lt: startOfTomorrow } },
        select: { skuId: true },
        distinct: ['skuId'],
      }),
      prisma.wholesaleDispatch.aggregate({
        where: { dispatchDate: { gte: startOfToday, lt: startOfTomorrow } },
        _sum: { cartonsDispatched: true, totalAmount: true },
      }),
      prisma.sku.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          brand: true,
          minStockThreshold: true,
        },
      }),
      prisma.inventoryBatch.findMany({
        where: {
          isActive: true,
          cartonsRemaining: { gt: 0 },
          expiryDate: { gt: today, lte: ninetyDaysLater },
        },
        select: {
          batchNumber: true,
          expiryDate: true,
          cartonsRemaining: true,
          purchasePrice: true,
          sku: { select: { name: true } },
        },
        orderBy: { expiryDate: 'asc' },
      }),
      prisma.wholesaleDispatch.findMany({
        where: { dispatchDate: { gte: monthStart, lt: monthEnd } },
        select: {
          skuId: true,
          cartonsDispatched: true,
          totalAmount: true,
          batch: { select: { purchasePrice: true } },
          sku: { select: { name: true, brand: true } },
        },
      }),
      prisma.sku.findMany({
        where: { isActive: true },
        select: { id: true, name: true, brand: true },
      }),
      prisma.wholesaleDispatch.findMany({
        where: { dispatchDate: { gte: ninetyDaysAgo } },
        select: { skuId: true },
        distinct: ['skuId'],
      }),
    ]);

    const totalStockValue = Number(
      activeBatches
        .reduce((sum, b) => sum + b.cartonsRemaining * Number(b.purchasePrice), 0)
        .toFixed(2)
    );

    const utilizationRows = await Promise.all(
      godowns.map(async (godown) => {
        const utilization = await calculateGodownUtilization(godown.id);
        return {
          godownName: godown.name,
          utilizationPercent: utilization.utilizationPercent,
          occupiedVolume: utilization.occupiedVolume,
          freeVolume: utilization.freeVolume,
        };
      })
    );

    const totalGodownUtilization = godowns.length
      ? Number(
          (
            utilizationRows.reduce((sum, row) => sum + row.utilizationPercent, 0) / godowns.length
          ).toFixed(2)
        )
      : 0;

    const totalPendingUdhar = Number(
      (
        Number(pendingUdharAgg._sum.totalAmount ?? 0) - Number(pendingUdharAgg._sum.amountPaid ?? 0)
      ).toFixed(2)
    );

    const expiryRiskValue = Number(
      expiringBatchRows
        .reduce((sum, row) => sum + row.cartonsRemaining * Number(row.purchasePrice), 0)
        .toFixed(2)
    );

    const stockBySku = new Map<string, number>();
    for (const batch of activeBatches) {
      stockBySku.set(batch.skuId, (stockBySku.get(batch.skuId) ?? 0) + batch.cartonsRemaining);
    }

    const lowStockProducts = lowStockSkus
      .map((sku) => {
        const currentStock = stockBySku.get(sku.id) ?? 0;
        if (currentStock > sku.minStockThreshold) return null;
        return {
          id: sku.id,
          name: sku.name,
          brand: sku.brand,
          currentStock,
          threshold: sku.minStockThreshold,
          status: currentStock <= Math.floor(sku.minStockThreshold / 2) ? ('CRITICAL' as const) : ('LOW' as const),
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .sort((a, b) => a.currentStock - b.currentStock);

    const expiringSoon = expiringBatchRows
      .map((row) => ({
        skuName: row.sku.name,
        batchNumber: row.batchNumber,
        expiryDate: row.expiryDate,
        daysLeft: dayDiff(today, row.expiryDate),
        cartons: row.cartonsRemaining,
        valueAtRisk: Number((row.cartonsRemaining * Number(row.purchasePrice)).toFixed(2)),
      }))
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 10);

    const monthlyBySku = new Map<string, { skuName: string; brand: string; cartons: number; revenue: number; profit: number }>();
    for (const row of monthlyDispatches) {
      const revenue = Number(row.totalAmount);
      const profit = revenue - row.cartonsDispatched * Number(row.batch.purchasePrice);
      const existing = monthlyBySku.get(row.skuId);
      if (existing) {
        existing.cartons += row.cartonsDispatched;
        existing.revenue += revenue;
        existing.profit += profit;
      } else {
        monthlyBySku.set(row.skuId, {
          skuName: row.sku.name,
          brand: row.sku.brand,
          cartons: row.cartonsDispatched,
          revenue,
          profit,
        });
      }
    }

    const fastMovingProducts = Array.from(monthlyBySku.values())
      .sort((a, b) => b.cartons - a.cartons)
      .slice(0, 5)
      .map((row) => ({
        skuName: row.skuName,
        brand: row.brand,
        monthlySales: row.cartons,
        monthlyRevenue: Number(row.revenue.toFixed(2)),
      }));

    const recentSoldSet = new Set(recentDispatchSkuIds.map((row) => row.skuId));
    const deadCandidates = allSkus.filter((sku) => !recentSoldSet.has(sku.id));

    const [lastSaleRows] = await prisma.$transaction([
      prisma.wholesaleDispatch.findMany({
        where: { skuId: { in: deadCandidates.map((sku) => sku.id) } },
        select: { skuId: true, dispatchDate: true },
        orderBy: [{ skuId: 'asc' }, { dispatchDate: 'desc' }],
        distinct: ['skuId'],
      }),
    ]);
    const lastSaleBySku = new Map(lastSaleRows.map((row) => [row.skuId, row.dispatchDate]));

    const deadStockAll = deadCandidates.map((sku) => {
        const currentStock = stockBySku.get(sku.id) ?? 0;
        const value = activeBatches
          .filter((b) => b.skuId === sku.id)
          .reduce((sum, b) => sum + b.cartonsRemaining * Number(b.purchasePrice), 0);
        const lastSaleDate = lastSaleBySku.get(sku.id) ?? null;
        const deadDays = lastSaleDate ? dayDiff(lastSaleDate, today) : 9999;

        return {
          skuName: sku.name,
          brand: sku.brand,
          lastSaleDate,
          deadDays,
          currentStock,
          value: Number(value.toFixed(2)),
        };
      })
      .sort((a, b) => b.deadDays - a.deadDays);

    const deadStockProducts = deadStockAll
      .slice(0, 5);

    const deadStockValue = Number(deadStockAll.reduce((sum, row) => sum + row.value, 0).toFixed(2));
    const monthlySales = Number(Array.from(monthlyBySku.values()).reduce((sum, row) => sum + row.revenue, 0).toFixed(2));
    const monthlyProfit = Number(Array.from(monthlyBySku.values()).reduce((sum, row) => sum + row.profit, 0).toFixed(2));

    return {
      totalStockValue,
      totalGodownUtilization,
      totalPendingUdhar,
      expiryRiskValue,
      todayInward: {
        cartonsReceived: todayInwardAgg._sum.cartonsReceived ?? 0,
        skusReceived: todayInwardSkuDistinct.length,
      },
      todayOutward: {
        cartonsDispatched: todayOutwardAgg._sum.cartonsDispatched ?? 0,
        revenue: Number(Number(todayOutwardAgg._sum.totalAmount ?? 0).toFixed(2)),
      },
      lowStockProducts,
      expiringSoon,
      fastMovingProducts,
      deadStockProducts,
      deadStockValue,
      monthlySales,
      monthlyProfit,
    };
  }

  async getDashboardCharts(): Promise<DashboardCharts> {
    const now = new Date();
    const monthStarts: Date[] = [];
    for (let i = 5; i >= 0; i -= 1) {
      monthStarts.push(new Date(now.getFullYear(), now.getMonth() - i, 1));
    }
    const firstMonthStart = monthStarts[0];
    const nextMonthAfterCurrent = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    const [dispatchRows, godowns] = await prisma.$transaction([
      prisma.wholesaleDispatch.findMany({
        where: { dispatchDate: { gte: firstMonthStart, lt: nextMonthAfterCurrent } },
        select: {
          dispatchDate: true,
          cartonsDispatched: true,
          totalAmount: true,
          batch: { select: { purchasePrice: true } },
          sku: { select: { category: true } },
        },
      }),
      prisma.godown.findMany({
        where: { isActive: true },
        select: { id: true, name: true },
      }),
    ]);

    const monthlyMap = new Map<string, { revenue: number; cartons: number; cost: number }>();
    for (const start of monthStarts) {
      const key = `${start.getFullYear()}-${start.getMonth() + 1}`;
      monthlyMap.set(key, { revenue: 0, cartons: 0, cost: 0 });
    }

    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const currentMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const categoryRevenue = new Map<string, number>();

    for (const row of dispatchRows) {
      const monthKey = `${row.dispatchDate.getFullYear()}-${row.dispatchDate.getMonth() + 1}`;
      const stats = monthlyMap.get(monthKey);
      const revenue = Number(row.totalAmount);
      const cost = row.cartonsDispatched * Number(row.batch.purchasePrice);
      if (stats) {
        stats.revenue += revenue;
        stats.cartons += row.cartonsDispatched;
        stats.cost += cost;
      }

      if (row.dispatchDate >= currentMonthStart && row.dispatchDate < currentMonthEnd) {
        categoryRevenue.set(row.sku.category, (categoryRevenue.get(row.sku.category) ?? 0) + revenue);
      }
    }

    const salesTrend = monthStarts.map((start) => {
      const key = `${start.getFullYear()}-${start.getMonth() + 1}`;
      const stats = monthlyMap.get(key)!;
      return {
        month: MONTH_LABELS[start.getMonth()],
        year: start.getFullYear(),
        revenue: Number(stats.revenue.toFixed(2)),
        cartons: stats.cartons,
      };
    });

    const profitTrend = monthStarts.map((start) => {
      const key = `${start.getFullYear()}-${start.getMonth() + 1}`;
      const stats = monthlyMap.get(key)!;
      const profit = stats.revenue - stats.cost;
      return {
        month: MONTH_LABELS[start.getMonth()],
        year: start.getFullYear(),
        profit: Number(profit.toFixed(2)),
        margin: safePercent(profit, stats.revenue),
      };
    });

    const currentMonthTotalRevenue = Array.from(categoryRevenue.values()).reduce((sum, v) => sum + v, 0);
    const categoryBreakdown = Array.from(categoryRevenue.entries())
      .map(([category, revenue]) => ({
        category,
        revenue: Number(revenue.toFixed(2)),
        percentage: safePercent(revenue, currentMonthTotalRevenue),
      }))
      .sort((a, b) => b.revenue - a.revenue);

    const godownUtilization = await Promise.all(
      godowns.map(async (godown) => {
        const utilization = await calculateGodownUtilization(godown.id);
        return {
          godownName: godown.name,
          utilizationPercent: utilization.utilizationPercent,
          occupiedVolume: utilization.occupiedVolume,
          freeVolume: utilization.freeVolume,
        };
      })
    );

    return {
      salesTrend,
      profitTrend,
      categoryBreakdown,
      godownUtilization,
    };
  }
}
