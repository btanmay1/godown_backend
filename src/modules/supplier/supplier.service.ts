import prisma from '../../config/database';

export class SupplierService {
  /**
   * Retrieves all suppliers.
   */
  async getAllSuppliers() {
    return await prisma.supplier.findMany({
      orderBy: { name: 'asc' },
    });
  }

  /**
   * Retrieves a single supplier by ID.
   */
  async getSupplierById(id: string) {
    const supplier = await prisma.supplier.findUnique({
      where: { id },
    });
    if (!supplier) {
      throw new Error('Supplier not found');
    }
    return supplier;
  }

  /**
   * Creates a new supplier.
   */
  async createSupplier(data: any) {
    return await prisma.supplier.create({
      data,
    });
  }

  /**
   * Updates an existing supplier profile.
   */
  async updateSupplier(id: string, data: any) {
    const existing = await prisma.supplier.findUnique({ where: { id } });
    if (!existing) {
      throw new Error('Supplier not found');
    }

    return await prisma.supplier.update({
      where: { id },
      data,
    });
  }

  /**
   * Performs soft delete by marking supplier as inactive.
   */
  async deleteSupplier(id: string) {
    const existing = await prisma.supplier.findUnique({ where: { id } });
    if (!existing) {
      throw new Error('Supplier not found');
    }

    return await prisma.supplier.update({
      where: { id },
      data: { isActive: false },
    });
  }
}
