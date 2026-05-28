import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { errorHandler } from './middleware/errorHandler';

// Placeholder route imports - will be uncommented as modules are built
import authRoutes from './modules/auth/auth.routes';
import skuRoutes from './modules/sku/sku.routes';
// import godownRoutes from './modules/godown/godown.routes';
// import supplierRoutes from './modules/supplier/supplier.routes';
// import buyerRoutes from './modules/buyer/buyer.routes';
import inventoryRoutes from './modules/inventory/inventory.routes';
import dispatchRoutes from './modules/dispatch/dispatch.routes';
import shopTransferRoutes from './modules/shopTransfer/shopTransfer.routes';
// import expiryRoutes from './modules/expiry/expiry.routes';
import analyticsRoutes from './modules/analytics/analytics.routes';
import dashboardRoutes from './modules/dashboard/dashboard.routes';
// import paymentRoutes from './modules/payment/payment.routes';

const app = express();
const PORT = process.env.PORT || 3001;

// CORS configuration
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true
}));

// Request logging
app.use(morgan('dev'));

// Body parsing with 10mb limit
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString()
  });
});

// API Routes Router
const apiRouter = express.Router();

// Placeholder for router mounts:
apiRouter.use('/auth', authRoutes);
apiRouter.use('/skus', skuRoutes);
// apiRouter.use('/godowns', godownRoutes);
// apiRouter.use('/suppliers', supplierRoutes);
// apiRouter.use('/buyers', buyerRoutes);
apiRouter.use('/inventory', inventoryRoutes);
apiRouter.use('/dispatches', dispatchRoutes);
apiRouter.use('/shop-transfers', shopTransferRoutes);
// apiRouter.use('/expiry', expiryRoutes);
apiRouter.use('/analytics', analyticsRoutes);
apiRouter.use('/dashboard', dashboardRoutes);
// apiRouter.use('/payments', paymentRoutes);

apiRouter.get('/', (req, res) => {
  res.json({ message: 'Godown Management System API is online' });
});

app.use('/api', apiRouter);

// Global error handler
app.use(errorHandler);

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
