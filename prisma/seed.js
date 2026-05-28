"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const bcrypt = __importStar(require("bcryptjs"));
const prisma = new client_1.PrismaClient();
async function main() {
    console.log('Clearing existing data...');
    // Clear tables in reverse order of relations to prevent foreign key violations
    await prisma.payment.deleteMany();
    await prisma.wholesaleDispatch.deleteMany();
    await prisma.shopTransfer.deleteMany();
    await prisma.shopReconciliation.deleteMany();
    await prisma.shopInventory.deleteMany();
    await prisma.stockAdjustment.deleteMany();
    await prisma.expiryLoss.deleteMany();
    await prisma.inventoryLedger.deleteMany();
    await prisma.inventoryBatch.deleteMany();
    await prisma.user.deleteMany();
    await prisma.sku.deleteMany();
    await prisma.godown.deleteMany();
    await prisma.supplier.deleteMany();
    await prisma.buyer.deleteMany();
    console.log('Seeding users...');
    const adminPasswordHash = await bcrypt.hash('admin123', 10);
    await prisma.user.create({
        data: {
            name: 'Admin',
            email: 'admin@godown.com',
            password: adminPasswordHash,
        },
    });
    console.log('Seeding godowns...');
    const godown1 = await prisma.godown.create({
        data: {
            name: 'Main Godown',
            length: 20,
            width: 15,
            height: 5,
            efficiencyFactor: 0.70,
            passageVolume: 50,
        },
    });
    const godown2 = await prisma.godown.create({
        data: {
            name: 'Secondary Godown',
            length: 12,
            width: 10,
            height: 4,
            efficiencyFactor: 0.65,
            passageVolume: 20,
        },
    });
    console.log('Seeding suppliers...');
    const supplier1 = await prisma.supplier.create({
        data: { name: 'Britannia Industries', phone: '9876543210', gstNumber: '29AAAAB0000A1Z5' },
    });
    const supplier2 = await prisma.supplier.create({
        data: { name: 'Parle Products', phone: '9876543211', gstNumber: '27AAAAC0000A1Z3' },
    });
    const supplier3 = await prisma.supplier.create({
        data: { name: 'ITC Limited', phone: '9876543212', gstNumber: '19AAAAD0000A1Z1' },
    });
    console.log('Seeding buyers...');
    await prisma.buyer.create({
        data: { name: 'Ramesh General Store', phone: '9988776655', creditLimit: 50000, address: 'MG Road, Delhi' },
    });
    await prisma.buyer.create({
        data: { name: 'Krishna Traders', phone: '9988776656', creditLimit: 75000, address: 'Chandni Chowk, Delhi' },
    });
    await prisma.buyer.create({
        data: { name: 'Sharma Wholesale', phone: '9988776657', creditLimit: 100000, address: 'Karol Bagh, Delhi' },
    });
    await prisma.buyer.create({
        data: { name: 'Patel Bros', phone: '9988776658', creditLimit: 30000, address: 'Lajpat Nagar, Delhi' },
    });
    await prisma.buyer.create({
        data: { name: 'Gupta Distributors', phone: '9988776659', creditLimit: 150000, address: 'Connaught Place, Delhi' },
    });
    console.log('Seeding SKUs...');
    const skusData = [
        {
            name: 'Oreo Original', brand: 'Cadbury', category: 'Biscuits',
            mrp: 10, wholesalePrice: 350, retailPrice: 10, purchasePrice: 300,
            cartonLength: 0.4, cartonWidth: 0.3, cartonHeight: 0.3,
            cartonWeight: 8, unitsPerCarton: 48, unitType: 'packets',
            minStockThreshold: 20, shelfLifeDays: 270
        },
        {
            name: 'Parle G', brand: 'Parle', category: 'Biscuits',
            mrp: 5, wholesalePrice: 160, retailPrice: 5, purchasePrice: 140,
            cartonLength: 0.5, cartonWidth: 0.35, cartonHeight: 0.25,
            cartonWeight: 10, unitsPerCarton: 72, unitType: 'packets',
            minStockThreshold: 30, shelfLifeDays: 180
        },
        {
            name: 'Britannia Good Day', brand: 'Britannia', category: 'Biscuits',
            mrp: 30, wholesalePrice: 280, retailPrice: 30, purchasePrice: 240,
            cartonLength: 0.45, cartonWidth: 0.32, cartonHeight: 0.28,
            cartonWeight: 9, unitsPerCarton: 24, unitType: 'packets',
            minStockThreshold: 15, shelfLifeDays: 240
        },
        {
            name: 'Dairy Milk 20g', brand: 'Cadbury', category: 'Chocolates',
            mrp: 20, wholesalePrice: 480, retailPrice: 20, purchasePrice: 420,
            cartonLength: 0.35, cartonWidth: 0.28, cartonHeight: 0.20,
            cartonWeight: 5, unitsPerCarton: 48, unitType: 'pieces',
            minStockThreshold: 10, shelfLifeDays: 365
        },
        {
            name: 'KitKat 4 Finger', brand: 'Nestle', category: 'Chocolates',
            mrp: 30, wholesalePrice: 420, retailPrice: 30, purchasePrice: 360,
            cartonLength: 0.38, cartonWidth: 0.30, cartonHeight: 0.22,
            cartonWeight: 6, unitsPerCarton: 36, unitType: 'pieces',
            minStockThreshold: 10, shelfLifeDays: 365
        },
        {
            name: 'Mentos Mint', brand: 'Perfetti', category: 'Candies',
            mrp: 5, wholesalePrice: 120, retailPrice: 5, purchasePrice: 95,
            cartonLength: 0.30, cartonWidth: 0.25, cartonHeight: 0.20,
            cartonWeight: 4, unitsPerCarton: 72, unitType: 'rolls',
            minStockThreshold: 25, shelfLifeDays: 365
        },
        {
            name: 'Polo Mint', brand: 'Nestle', category: 'Candies',
            mrp: 5, wholesalePrice: 110, retailPrice: 5, purchasePrice: 88,
            cartonLength: 0.28, cartonWidth: 0.22, cartonHeight: 0.18,
            cartonWeight: 3, unitsPerCarton: 72, unitType: 'rolls',
            minStockThreshold: 20, shelfLifeDays: 365
        },
        {
            name: 'Hide & Seek', brand: 'Parle', category: 'Biscuits',
            mrp: 30, wholesalePrice: 260, retailPrice: 30, purchasePrice: 220,
            cartonLength: 0.42, cartonWidth: 0.30, cartonHeight: 0.25,
            cartonWeight: 7, unitsPerCarton: 24, unitType: 'packets',
            minStockThreshold: 12, shelfLifeDays: 180
        },
        {
            name: 'Lays Classic Salted', brand: 'PepsiCo', category: 'Wafers',
            mrp: 20, wholesalePrice: 460, retailPrice: 20, purchasePrice: 400,
            cartonLength: 0.60, cartonWidth: 0.40, cartonHeight: 0.35,
            cartonWeight: 6, unitsPerCarton: 36, unitType: 'packets',
            minStockThreshold: 15, shelfLifeDays: 120
        },
        {
            name: 'Kurkure Masala', brand: 'PepsiCo', category: 'Wafers',
            mrp: 20, wholesalePrice: 440, retailPrice: 20, purchasePrice: 385,
            cartonLength: 0.55, cartonWidth: 0.38, cartonHeight: 0.32,
            cartonWeight: 5.5, unitsPerCarton: 36, unitType: 'packets',
            minStockThreshold: 15, shelfLifeDays: 120
        },
        {
            name: 'Eclairs Toffee', brand: 'Cadbury', category: 'Candies',
            mrp: 1, wholesalePrice: 90, retailPrice: 1, purchasePrice: 72,
            cartonLength: 0.35, cartonWidth: 0.25, cartonHeight: 0.20,
            cartonWeight: 5, unitsPerCarton: 160, unitType: 'pieces',
            minStockThreshold: 20, shelfLifeDays: 270
        },
        {
            name: 'Bourbon Biscuits', brand: 'Britannia', category: 'Biscuits',
            mrp: 30, wholesalePrice: 270, retailPrice: 30, purchasePrice: 230,
            cartonLength: 0.44, cartonWidth: 0.31, cartonHeight: 0.26,
            cartonWeight: 8, unitsPerCarton: 24, unitType: 'packets',
            minStockThreshold: 12, shelfLifeDays: 240
        }
    ];
    const skus = [];
    for (const data of skusData) {
        const sku = await prisma.sku.create({ data });
        skus.push(sku);
    }
    console.log('Seeding Inventory Batches, Ledgers, and Shop Inventory...');
    const today = new Date();
    // Helper to add/sub days
    const addDays = (date, days) => {
        const result = new Date(date);
        result.setDate(result.getDate() + days);
        return result;
    };
    const subDays = (date, days) => {
        return addDays(date, -days);
    };
    const suppliers = [supplier1, supplier2, supplier3];
    const godowns = [godown1, godown2];
    for (let i = 0; i < skus.length; i++) {
        const sku = skus[i];
        const supplier = suppliers[i % suppliers.length];
        // Batch 1: received 60 days ago, manufactured 80 days ago, expires in 200 days, cartonsReceived: 50, cartonsRemaining: 30
        const b1Received = subDays(today, 60);
        const b1Mfg = subDays(today, 80);
        const b1Exp = addDays(today, 200);
        const godownB1 = godowns[i % godowns.length];
        const batch1 = await prisma.inventoryBatch.create({
            data: {
                skuId: sku.id,
                godownId: godownB1.id,
                supplierId: supplier.id,
                batchNumber: `B1-${sku.name.replace(/\s+/g, '').toUpperCase()}-${i}`,
                manufacturingDate: b1Mfg,
                expiryDate: b1Exp,
                purchasePrice: sku.purchasePrice,
                cartonsReceived: 50,
                cartonsRemaining: 30,
                invoiceNumber: `INV-B1-${i}`,
                receivedDate: b1Received
            }
        });
        await prisma.inventoryLedger.create({
            data: {
                skuId: sku.id,
                godownId: godownB1.id,
                batchId: batch1.id,
                transactionType: 'INWARD',
                quantity: 50,
                unitType: 'CARTONS',
                referenceId: batch1.invoiceNumber,
                notes: 'Initial seed batch 1 inward'
            }
        });
        // Batch 2: received 30 days ago, manufactured 40 days ago, expires in 240 days, cartonsReceived: 40, cartonsRemaining: 38
        const b2Received = subDays(today, 30);
        const b2Mfg = subDays(today, 40);
        const b2Exp = addDays(today, 240);
        const godownB2 = godowns[(i + 1) % godowns.length];
        const batch2 = await prisma.inventoryBatch.create({
            data: {
                skuId: sku.id,
                godownId: godownB2.id,
                supplierId: supplier.id,
                batchNumber: `B2-${sku.name.replace(/\s+/g, '').toUpperCase()}-${i}`,
                manufacturingDate: b2Mfg,
                expiryDate: b2Exp,
                purchasePrice: sku.purchasePrice,
                cartonsReceived: 40,
                cartonsRemaining: 38,
                invoiceNumber: `INV-B2-${i}`,
                receivedDate: b2Received
            }
        });
        await prisma.inventoryLedger.create({
            data: {
                skuId: sku.id,
                godownId: godownB2.id,
                batchId: batch2.id,
                transactionType: 'INWARD',
                quantity: 40,
                unitType: 'CARTONS',
                referenceId: batch2.invoiceNumber,
                notes: 'Initial seed batch 2 inward'
            }
        });
        // Batch 3: Expires in 25 days (for alerts) - Create for Oreo Original, KitKat, and Lays Classic
        if (i === 0 || i === 4 || i === 8) {
            const b3Received = subDays(today, 10);
            const b3Mfg = subDays(today, 30);
            const b3Exp = addDays(today, 25);
            const godownB3 = godowns[(i + 2) % godowns.length];
            const batch3 = await prisma.inventoryBatch.create({
                data: {
                    skuId: sku.id,
                    godownId: godownB3.id,
                    supplierId: supplier.id,
                    batchNumber: `B3-${sku.name.replace(/\s+/g, '').toUpperCase()}-${i}`,
                    manufacturingDate: b3Mfg,
                    expiryDate: b3Exp,
                    purchasePrice: sku.purchasePrice,
                    cartonsReceived: 20,
                    cartonsRemaining: 15,
                    invoiceNumber: `INV-B3-${i}`,
                    receivedDate: b3Received
                }
            });
            await prisma.inventoryLedger.create({
                data: {
                    skuId: sku.id,
                    godownId: godownB3.id,
                    batchId: batch3.id,
                    transactionType: 'INWARD',
                    quantity: 20,
                    unitType: 'CARTONS',
                    referenceId: batch3.invoiceNumber,
                    notes: 'Near-expiry seed batch 3 inward'
                }
            });
        }
        // ShopInventory record with 50 units already in shop
        await prisma.shopInventory.create({
            data: {
                skuId: sku.id,
                currentUnits: 50,
                lastUpdated: today
            }
        });
    }
    console.log('Database seeding completed successfully.');
}
main()
    .catch((e) => {
    console.error('Error during database seeding:', e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
//# sourceMappingURL=seed.js.map