import { Router } from 'express';
import signalRoutes from './signals';
import leadRoutes from './leads';
import researchRoutes from './research';
import outreachRoutes from './outreach';
import { getAllQueueStats } from '@/services/queue';
import { twentyCrmClient } from '@/services/crm/twentyClient';
import { asyncHandler } from '@/middleware/errorHandler';

const router = Router();

// Health check endpoint
router.get('/health', (req, res) => {
  res.json({
    success: true,
    data: {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '0.1.0',
    },
  });
});

// System status endpoint
router.get(
  '/status',
  asyncHandler(async (req, res) => {
    const [queueStats, crmConnected] = await Promise.all([
      getAllQueueStats(),
      twentyCrmClient.testConnection().catch(() => false),
    ]);

    res.json({
      success: true,
      data: {
        status: 'operational',
        timestamp: new Date().toISOString(),
        services: {
          crm: crmConnected ? 'connected' : 'disconnected',
          queues: queueStats,
        },
      },
    });
  })
);

// Mount route modules
router.use('/signals', signalRoutes);
router.use('/leads', leadRoutes);
router.use('/research', researchRoutes);
router.use('/outreach', outreachRoutes);

export default router;
