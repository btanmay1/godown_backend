import prisma from '../config/database';

export interface BatchAllocation {
  batchId: string;
  cartonsToUse: number;
}

/**
 * Implements FEFO (First Expiry First Out) to allocate stock batches for dispatches.
 * Selects batches for a given SKU in a specific godown ordered by earliest expiry.
 * Handles allocation across multiple batches if necessary.
 * 
 * @throws Error if insufficient total stock is available.
 */
export async function selectBatchForDispatch(
  skuId: string,
  godownId: string,
  cartonsNeeded: number
): Promise<BatchAllocation[]> {
  if (cartonsNeeded <= 0) {
    throw new Error('Requested dispatch quantity must be greater than zero.');
  }

  // Get active batches in the specified godown with positive stock, sorted by earliest expiry
  const batches = await prisma.inventoryBatch.findMany({
    where: {
      skuId,
      godownId,
      isActive: true,
      cartonsRemaining: {
        gt: 0,
      },
    },
    orderBy: {
      expiryDate: 'asc',
    },
  });

  const totalAvailable = batches.reduce((sum, b) => sum + b.cartonsRemaining, 0);

  if (totalAvailable < cartonsNeeded) {
    throw new Error(
      `Insufficient stock in this godown. Requested: ${cartonsNeeded} cartons, Available: ${totalAvailable} cartons.`
    );
  }

  const allocation: BatchAllocation[] = [];
  let remainingNeeded = cartonsNeeded;

  for (const batch of batches) {
    if (remainingNeeded <= 0) break;

    const cartonsToUse = Math.min(batch.cartonsRemaining, remainingNeeded);
    allocation.push({
      batchId: batch.id,
      cartonsToUse,
    });

    remainingNeeded -= cartonsToUse;
  }

  return allocation;
}
