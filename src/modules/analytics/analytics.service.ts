import prisma from '../../config/database';

type SalesWindow = { start: Date; end: Date };

interface MonthlySalesItem {
  skuId: string;
  skuName: string;
  brand: string;
  category: string;
  cartonsDispatched: number;
  totalRevenue: number;
  percentOfTotal: number;
}

interface MonthlyProfitItem {
  skuId: string;
  skuName: string;
  revenue: number;
  cost: number;
  profit: number;
  marginPercent: number;
}

type MovementClass = 'FAST' | 'MEDIUM' | 'SLOW' | 'DEAD';

interface FastSlowMovingItem {
  skuId: string;
  skuName: string;
  brand: string;
  category: string;
  monthlyAverageCartons: number;
  totalLast3MonthsCartons: number;
  daysSinceLastDispatch: number | null;
  classification: MovementClass;
}

interface DeadStockItem {
  skuId: string;
  skuName: string;
  brand: string;
  category: string;
  currentStockCartons: number;
  currentStockValue: number;
  lastSaleDate: Date | null;
  deadDays: number;
}

interface StockAgeingItem {
  skuId: string;
  skuName: string;
  brand: string;
  category: string;
  oldestBatchAge: number;
  avgAge: number;
  totalCartons: number;
  totalValue: number;
}

interface ExpiryLossItem {
  skuId: string;
  skuName: string;
  brand: string;
  category: string;
  totalQuantity: number;
  totalLoss: number;
}

interface CategoryPerformanceItem {
  category: string;
  revenue: number;
  profit: number;
  marginPercent: number;
  topProduct: string | null;
}

interface RefillFrequencyItem {
  skuId: string;
  skuName: string;
  brand: string;
  category: string;
  refillCount: number;
  totalUnitsTransferred: number;
  avgDaysBetweenRefills: number | null;
}

interface GodownSpaceEfficiencyItem {
  skuId: string;
  skuName: string;
  brand: string;
  category: string;
  cartonsRemaining: number;
  cartonVolume: number;
  spaceOccupied: number;
  monthlySales: number;
  spaceEfficiencyScore: number;
}

function monthWindow(month: number, year: number): SalesWindow {
  const start = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const end = new Date(year, month, 1, 0, 0, 0, 0);
  return { start, end };
}

function safePercent(value: number, total: number): number {
  if (total <= 0) return 0;
  return Number(((value / total) * 100).toFixed(2));
}

function dayDiff(from: Date, to: Date): number {
  return Math.floor((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

export class AnalyticsService {
  async getMonthlySales(month: number, year: number): Promise<MonthlySalesItem[]> {
    const { start, end } = monthWindow(month, year);
    const dispatches = await prisma.wholesaleDispatch.findMany({
      where: { dispatchDate: { gte: start, lt: end } },
      select: {
        skuId: true,
        cartonsDispatched: true,
        totalAmount: true,
        sku: { select: { name: true, brand: true, category: true } },
      },
    });

    const grouped = new Map<string, MonthlySalesItem>();
    let grandRevenue = 0;

    for (const row of dispatches) {
      const revenue = Number(row.totalAmount);
      grandRevenue += revenue;

      const existing = grouped.get(row.skuId);
      if (existing) {
        existing.cartonsDispatched += row.cartonsDispatched;
        existing.totalRevenue += revenue;
      } else {
        grouped.set(row.skuId, {
          skuId: row.skuId,
          skuName: row.sku.name,
          brand: row.sku.brand,
          category: row.sku.category,
          cartonsDispatched: row.cartonsDispatched,
          totalRevenue: revenue,
          percentOfTotal: 0,
        });
      }
    }

    const result = Array.from(grouped.values()).map((item) => ({
      ...item,
      totalRevenue: Number(item.totalRevenue.toFixed(2)),
      percentOfTotal: safePercent(item.totalRevenue, grandRevenue),
    }));

    return result.sort((a, b) => b.totalRevenue - a.totalRevenue);
  }

  async getMonthlyProfit(month: number, year: number): Promise<MonthlyProfitItem[]> {
    const { start, end } = monthWindow(month, year);
    const dispatches = await prisma.wholesaleDispatch.findMany({
      where: { dispatchDate: { gte: start, lt: end } },
      select: {
        skuId: true,
        cartonsDispatched: true,
        totalAmount: true,
        sellingPrice: true,
        batch: { select: { purchasePrice: true } },
        sku: { select: { name: true } },
      },
    });

    const grouped = new Map<string, MonthlyProfitItem>();

    for (const row of dispatches) {
      const revenue = Number(row.totalAmount);
      const unitCost = Number(row.batch.purchasePrice);
      const cost = unitCost * row.cartonsDispatched;
      const profit = revenue - cost;

      const existing = grouped.get(row.skuId);
      if (existing) {
        existing.revenue += revenue;
        existing.cost += cost;
        existing.profit += profit;
      } else {
        grouped.set(row.skuId, {
          skuId: row.skuId,
          skuName: row.sku.name,
          revenue,
          cost,
          profit,
          marginPercent: 0,
        });
      }
    }

    const result = Array.from(grouped.values()).map((item) => ({
      ...item,
      revenue: Number(item.revenue.toFixed(2)),
      cost: Number(item.cost.toFixed(2)),
      profit: Number(item.profit.toFixed(2)),
      marginPercent: safePercent(item.profit, item.revenue),
    }));

    return result.sort((a, b) => b.profit - a.profit);
  }

  async getFastSlowMoving(): Promise<FastSlowMovingItem[]> {
    const today = new Date();
    const ninetyDaysAgo = new Date(today);
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    const [skus, recentDispatches] = await prisma.$transaction([
      prisma.sku.findMany({
        where: { isActive: true },
        select: { id: true, name: true, brand: true, category: true },
      }),
      prisma.wholesaleDispatch.findMany({
        where: { dispatchDate: { gte: ninetyDaysAgo } },
        select: { skuId: true, cartonsDispatched: true, dispatchDate: true },
      }),
    ]);

    const grouped = new Map<
      string,
      { cartons: number; lastDispatchDate: Date | null }
    >();

    for (const row of recentDispatches) {
      const existing = grouped.get(row.skuId);
      if (existing) {
        existing.cartons += row.cartonsDispatched;
        if (!existing.lastDispatchDate || row.dispatchDate > existing.lastDispatchDate) {
          existing.lastDispatchDate = row.dispatchDate;
        }
      } else {
        grouped.set(row.skuId, {
          cartons: row.cartonsDispatched,
          lastDispatchDate: row.dispatchDate,
        });
      }
    }

    const result: FastSlowMovingItem[] = skus.map((sku) => {
      const aggregate = grouped.get(sku.id);
      const total = aggregate?.cartons ?? 0;
      const monthlyAverage = Number((total / 3).toFixed(2));
      const daysSinceLastDispatch = aggregate?.lastDispatchDate
        ? dayDiff(aggregate.lastDispatchDate, today)
        : null;

      let classification: MovementClass = 'SLOW';
      if (!aggregate || total === 0) {
        classification = 'DEAD';
      } else if (monthlyAverage > 20) {
        classification = 'FAST';
      } else if (monthlyAverage >= 10) {
        classification = 'MEDIUM';
      } else {
        classification = 'SLOW';
      }

      return {
        skuId: sku.id,
        skuName: sku.name,
        brand: sku.brand,
        category: sku.category,
        monthlyAverageCartons: monthlyAverage,
        totalLast3MonthsCartons: total,
        daysSinceLastDispatch,
        classification,
      };
    });

    return result.sort((a, b) => b.monthlyAverageCartons - a.monthlyAverageCartons);
  }

  async getDeadStock(): Promise<DeadStockItem[]> {
    const today = new Date();
    const cutoff = new Date(today);
    cutoff.setDate(cutoff.getDate() - 90);

    const [skus, batchStock, recentDispatches] = await prisma.$transaction([
      prisma.sku.findMany({
        where: { isActive: true },
        select: { id: true, name: true, brand: true, category: true },
      }),
      prisma.inventoryBatch.findMany({
        where: { isActive: true, cartonsRemaining: { gt: 0 } },
        select: { skuId: true, cartonsRemaining: true, purchasePrice: true },
      }),
      prisma.wholesaleDispatch.findMany({
        where: { dispatchDate: { gte: cutoff } },
        select: { skuId: true },
      }),
    ]);

    const activeSoldSkuIds = new Set(recentDispatches.map((d) => d.skuId));
    const stockBySku = new Map<string, { cartons: number; value: number }>();

    for (const batch of batchStock) {
      const value = batch.cartonsRemaining * Number(batch.purchasePrice);
      const existing = stockBySku.get(batch.skuId);
      if (existing) {
        existing.cartons += batch.cartonsRemaining;
        existing.value += value;
      } else {
        stockBySku.set(batch.skuId, { cartons: batch.cartonsRemaining, value });
      }
    }

    const deadSkus = skus.filter((sku) => !activeSoldSkuIds.has(sku.id));
    if (deadSkus.length === 0) return [];

    const lastSales = await prisma.wholesaleDispatch.findMany({
      where: { skuId: { in: deadSkus.map((sku) => sku.id) } },
      select: { skuId: true, dispatchDate: true },
      orderBy: [{ skuId: 'asc' }, { dispatchDate: 'desc' }],
      distinct: ['skuId'],
    });
    const lastSaleBySku = new Map(lastSales.map((r) => [r.skuId, r.dispatchDate]));

    const result: DeadStockItem[] = deadSkus.map((sku) => {
      const stock = stockBySku.get(sku.id) ?? { cartons: 0, value: 0 };
      const lastSaleDate = lastSaleBySku.get(sku.id) ?? null;
      const deadDays = lastSaleDate ? dayDiff(lastSaleDate, today) : 9999;

      return {
        skuId: sku.id,
        skuName: sku.name,
        brand: sku.brand,
        category: sku.category,
        currentStockCartons: stock.cartons,
        currentStockValue: Number(stock.value.toFixed(2)),
        lastSaleDate,
        deadDays,
      };
    });

    return result.sort((a, b) => b.deadDays - a.deadDays);
  }

  async getStockAgeing(): Promise<StockAgeingItem[]> {
    const today = new Date();
    const rows = await prisma.inventoryBatch.findMany({
      where: { isActive: true, cartonsRemaining: { gt: 0 } },
      select: {
        skuId: true,
        cartonsRemaining: true,
        purchasePrice: true,
        receivedDate: true,
        sku: { select: { name: true, brand: true, category: true } },
      },
    });

    const grouped = new Map<
      string,
      {
        skuName: string;
        brand: string;
        category: string;
        oldestBatchAge: number;
        ageSumWeighted: number;
        cartons: number;
        value: number;
      }
    >();

    for (const row of rows) {
      const age = dayDiff(row.receivedDate, today);
      const value = row.cartonsRemaining * Number(row.purchasePrice);

      const existing = grouped.get(row.skuId);
      if (existing) {
        existing.oldestBatchAge = Math.max(existing.oldestBatchAge, age);
        existing.ageSumWeighted += age * row.cartonsRemaining;
        existing.cartons += row.cartonsRemaining;
        existing.value += value;
      } else {
        grouped.set(row.skuId, {
          skuName: row.sku.name,
          brand: row.sku.brand,
          category: row.sku.category,
          oldestBatchAge: age,
          ageSumWeighted: age * row.cartonsRemaining,
          cartons: row.cartonsRemaining,
          value,
        });
      }
    }

    return Array.from(grouped.entries())
      .map(([skuId, item]) => ({
        skuId,
        skuName: item.skuName,
        brand: item.brand,
        category: item.category,
        oldestBatchAge: item.oldestBatchAge,
        avgAge: item.cartons > 0 ? Number((item.ageSumWeighted / item.cartons).toFixed(2)) : 0,
        totalCartons: item.cartons,
        totalValue: Number(item.value.toFixed(2)),
      }))
      .sort((a, b) => b.oldestBatchAge - a.oldestBatchAge);
  }

  async getExpiryLossReport(month?: number, year?: number): Promise<{
    items: ExpiryLossItem[];
    grandTotalQuantity: number;
    grandTotalLoss: number;
  }> {
    const where: { lossDate?: { gte: Date; lt: Date } } = {};
    if (month && year) {
      const window = monthWindow(month, year);
      where.lossDate = { gte: window.start, lt: window.end };
    }

    const rows = await prisma.expiryLoss.findMany({
      where,
      select: {
        skuId: true,
        quantity: true,
        totalLoss: true,
        sku: { select: { name: true, brand: true, category: true } },
      },
    });

    const grouped = new Map<string, ExpiryLossItem>();
    let grandTotalQuantity = 0;
    let grandTotalLoss = 0;

    for (const row of rows) {
      const loss = Number(row.totalLoss);
      grandTotalQuantity += row.quantity;
      grandTotalLoss += loss;

      const existing = grouped.get(row.skuId);
      if (existing) {
        existing.totalQuantity += row.quantity;
        existing.totalLoss += loss;
      } else {
        grouped.set(row.skuId, {
          skuId: row.skuId,
          skuName: row.sku.name,
          brand: row.sku.brand,
          category: row.sku.category,
          totalQuantity: row.quantity,
          totalLoss: loss,
        });
      }
    }

    const items = Array.from(grouped.values())
      .map((item) => ({
        ...item,
        totalLoss: Number(item.totalLoss.toFixed(2)),
      }))
      .sort((a, b) => b.totalLoss - a.totalLoss);

    return {
      items,
      grandTotalQuantity,
      grandTotalLoss: Number(grandTotalLoss.toFixed(2)),
    };
  }

  async getCategoryPerformance(month: number, year: number): Promise<CategoryPerformanceItem[]> {
    const { start, end } = monthWindow(month, year);
    const rows = await prisma.wholesaleDispatch.findMany({
      where: { dispatchDate: { gte: start, lt: end } },
      select: {
        skuId: true,
        cartonsDispatched: true,
        totalAmount: true,
        batch: { select: { purchasePrice: true } },
        sku: { select: { name: true, category: true } },
      },
    });

    const grouped = new Map<
      string,
      {
        revenue: number;
        cost: number;
        productRevenue: Map<string, { name: string; revenue: number }>;
      }
    >();

    for (const row of rows) {
      const category = row.sku.category;
      const revenue = Number(row.totalAmount);
      const cost = row.cartonsDispatched * Number(row.batch.purchasePrice);
      const productStats = { name: row.sku.name, revenue };

      const existing = grouped.get(category);
      if (existing) {
        existing.revenue += revenue;
        existing.cost += cost;
        const product = existing.productRevenue.get(row.skuId);
        if (product) {
          product.revenue += revenue;
        } else {
          existing.productRevenue.set(row.skuId, productStats);
        }
      } else {
        grouped.set(category, {
          revenue,
          cost,
          productRevenue: new Map([[row.skuId, productStats]]),
        });
      }
    }

    return Array.from(grouped.entries())
      .map(([category, stats]) => {
        const profit = stats.revenue - stats.cost;
        const topProduct = Array.from(stats.productRevenue.values()).sort(
          (a, b) => b.revenue - a.revenue
        )[0];

        return {
          category,
          revenue: Number(stats.revenue.toFixed(2)),
          profit: Number(profit.toFixed(2)),
          marginPercent: safePercent(profit, stats.revenue),
          topProduct: topProduct?.name ?? null,
        };
      })
      .sort((a, b) => b.revenue - a.revenue);
  }

  async getRefillFrequency(month: number, year: number): Promise<RefillFrequencyItem[]> {
    const { start, end } = monthWindow(month, year);
    const transfers = await prisma.shopTransfer.findMany({
      where: { transferDate: { gte: start, lt: end } },
      select: {
        skuId: true,
        transferDate: true,
        unitsAdded: true,
        sku: { select: { name: true, brand: true, category: true } },
      },
      orderBy: { transferDate: 'asc' },
    });

    const grouped = new Map<
      string,
      {
        skuName: string;
        brand: string;
        category: string;
        refillCount: number;
        totalUnitsTransferred: number;
        dates: Date[];
      }
    >();

    for (const row of transfers) {
      const existing = grouped.get(row.skuId);
      if (existing) {
        existing.refillCount += 1;
        existing.totalUnitsTransferred += row.unitsAdded;
        existing.dates.push(row.transferDate);
      } else {
        grouped.set(row.skuId, {
          skuName: row.sku.name,
          brand: row.sku.brand,
          category: row.sku.category,
          refillCount: 1,
          totalUnitsTransferred: row.unitsAdded,
          dates: [row.transferDate],
        });
      }
    }

    const results = Array.from(grouped.entries()).map(([skuId, stats]) => {
      let avgDaysBetweenRefills: number | null = null;

      if (stats.dates.length > 1) {
        let totalGap = 0;
        for (let i = 1; i < stats.dates.length; i += 1) {
          totalGap += dayDiff(stats.dates[i - 1], stats.dates[i]);
        }
        avgDaysBetweenRefills = Number((totalGap / (stats.dates.length - 1)).toFixed(2));
      }

      return {
        skuId,
        skuName: stats.skuName,
        brand: stats.brand,
        category: stats.category,
        refillCount: stats.refillCount,
        totalUnitsTransferred: stats.totalUnitsTransferred,
        avgDaysBetweenRefills,
      };
    });

    return results.sort((a, b) => b.refillCount - a.refillCount);
  }

  async getGodownSpaceEfficiency(): Promise<GodownSpaceEfficiencyItem[]> {
    const today = new Date();
    const lastMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const thisMonthStart = new Date(today.getFullYear(), today.getMonth(), 1);

    const [skus, stockRows, lastMonthDispatches] = await prisma.$transaction([
      prisma.sku.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          brand: true,
          category: true,
          cartonLength: true,
          cartonWidth: true,
          cartonHeight: true,
        },
      }),
      prisma.inventoryBatch.findMany({
        where: { isActive: true, cartonsRemaining: { gt: 0 } },
        select: { skuId: true, cartonsRemaining: true },
      }),
      prisma.wholesaleDispatch.findMany({
        where: { dispatchDate: { gte: lastMonthStart, lt: thisMonthStart } },
        select: { skuId: true, cartonsDispatched: true },
      }),
    ]);

    const stockBySku = new Map<string, number>();
    for (const row of stockRows) {
      stockBySku.set(row.skuId, (stockBySku.get(row.skuId) ?? 0) + row.cartonsRemaining);
    }

    const salesBySku = new Map<string, number>();
    for (const row of lastMonthDispatches) {
      salesBySku.set(row.skuId, (salesBySku.get(row.skuId) ?? 0) + row.cartonsDispatched);
    }

    const result: GodownSpaceEfficiencyItem[] = skus
      .map((sku) => {
        const cartonsRemaining = stockBySku.get(sku.id) ?? 0;
        const cartonVolume =
          Number(sku.cartonLength) * Number(sku.cartonWidth) * Number(sku.cartonHeight);
        const spaceOccupied = cartonVolume * cartonsRemaining;
        const monthlySales = salesBySku.get(sku.id) ?? 0;
        const spaceEfficiencyScore =
          spaceOccupied > 0 ? Number((monthlySales / spaceOccupied).toFixed(6)) : 0;

        return {
          skuId: sku.id,
          skuName: sku.name,
          brand: sku.brand,
          category: sku.category,
          cartonsRemaining,
          cartonVolume: Number(cartonVolume.toFixed(4)),
          spaceOccupied: Number(spaceOccupied.toFixed(4)),
          monthlySales,
          spaceEfficiencyScore,
        };
      })
      .filter((row) => row.cartonsRemaining > 0);

    return result.sort((a, b) => a.spaceEfficiencyScore - b.spaceEfficiencyScore);
  }
}
