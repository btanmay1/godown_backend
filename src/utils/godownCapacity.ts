import prisma from '../config/database';

export interface GodownUtilization {
  totalVolume: number;
  usableVolume: number;
  occupiedVolume: number;
  freeVolume: number;
  utilizationPercent: number;
  totalCartons: number;
}

/**
 * Calculates physical utilization metrics of a godown based on its dimensions,
 * efficiency factors, and the remaining cartons of active stock batches stored in it.
 */
export async function calculateGodownUtilization(godownId: string): Promise<GodownUtilization> {
  const godown = await prisma.godown.findUnique({
    where: { id: godownId },
  });

  if (!godown) {
    throw new Error(`Godown with ID ${godownId} not found.`);
  }

  // Convert Prisma Decimals to numbers for arithmetic
  const length = Number(godown.length);
  const width = Number(godown.width);
  const height = Number(godown.height);
  const efficiencyFactor = Number(godown.efficiencyFactor);
  const passageVolume = Number(godown.passageVolume);

  // Total physical volume: Length x Width x Height
  const totalVolume = length * width * height;
  
  // Usable volume accounts for aisles, passage corridors, and layout efficiency
  const usableVolume = (totalVolume * efficiencyFactor) - passageVolume;

  // Retrieve all active batches with non-zero remaining stock in this godown
  const batches = await prisma.inventoryBatch.findMany({
    where: {
      godownId,
      isActive: true,
      cartonsRemaining: {
        gt: 0,
      },
    },
    include: {
      sku: true,
    },
  });

  let occupiedVolume = 0;
  let totalCartons = 0;

  for (const batch of batches) {
    const sku = batch.sku;
    
    // cartonVolume = Length * Width * Height (all dimensions in meters as per seed)
    const cartonVolume = Number(sku.cartonLength) * Number(sku.cartonWidth) * Number(sku.cartonHeight);
    
    occupiedVolume += cartonVolume * batch.cartonsRemaining;
    totalCartons += batch.cartonsRemaining;
  }

  const freeVolume = usableVolume - occupiedVolume;
  const utilizationPercent = usableVolume > 0 ? (occupiedVolume / usableVolume) * 100 : 0;

  return {
    totalVolume: Number(totalVolume.toFixed(3)),
    usableVolume: Number(usableVolume.toFixed(3)),
    occupiedVolume: Number(occupiedVolume.toFixed(3)),
    freeVolume: Number(freeVolume.toFixed(3)),
    utilizationPercent: Number(utilizationPercent.toFixed(2)),
    totalCartons,
  };
}
