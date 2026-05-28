import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { errorHandler } from './middleware/errorHandler';
import authRouter from './modules/auth/auth.routes';
import skuRouter from './modules/sku/sku.routes';
import godownRouter from './modules/godown/godown.routes';
import supplierRouter from './modules/supplier/supplier.routes';
import buyerRouter from './modules/buyer/buyer.routes';
import inventoryRouter from './modules/inventory/inventory.routes';
import dispatchRouter from './modules/dispatch/dispatch.routes';
import shopTransferRouter from './modules/shopTransfer/shopTransfer.routes';
import expiryRouter from './modules/expiry/expiry.routes';
import paymentRouter from './modules/payment/payment.routes';
import analyticsRouter from './modules/analytics/analytics.routes';
import dashboardRouter from './modules/dashboard/dashboard.routes';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true,
}));

app.use(morgan('dev'));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRouter);
app.use('/api/sku', skuRouter);
app.use('/api/godown', godownRouter);
app.use('/api/supplier', supplierRouter);
app.use('/api/buyer', buyerRouter);
app.use('/api/inventory', inventoryRouter);
app.use('/api/dispatch', dispatchRouter);
app.use('/api/shop-transfer', shopTransferRouter);
app.use('/api/expiry', expiryRouter);
app.use('/api/payment', paymentRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/dashboard', dashboardRouter);

app.get('/api', (req, res) => {
  res.json({ message: 'Godown Management System API is online' });
});

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
