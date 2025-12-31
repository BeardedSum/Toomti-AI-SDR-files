// Re-export queue services
export { SignalProcessorQueue, signalProcessorQueue } from './signalProcessor';
export { OutreachSchedulerQueue, outreachSchedulerQueue } from './outreachScheduler';

import { signalProcessorQueue } from './signalProcessor';
import { outreachSchedulerQueue } from './outreachScheduler';
import { logger } from '@/utils/logger';

/**
 * Start all queue workers
 */
export function startAllWorkers(): void {
  logger.info('Starting all queue workers');
  signalProcessorQueue.startWorker();
  outreachSchedulerQueue.startWorker();
}

/**
 * Stop all queue workers
 */
export async function stopAllWorkers(): Promise<void> {
  logger.info('Stopping all queue workers');
  await signalProcessorQueue.stopWorker();
  await outreachSchedulerQueue.stopWorker();
}

/**
 * Get stats for all queues
 */
export async function getAllQueueStats(): Promise<{
  signalProcessor: Awaited<ReturnType<typeof signalProcessorQueue.getStats>>;
  outreachScheduler: Awaited<ReturnType<typeof outreachSchedulerQueue.getStats>>;
}> {
  const [signalProcessor, outreachScheduler] = await Promise.all([
    signalProcessorQueue.getStats(),
    outreachSchedulerQueue.getStats(),
  ]);

  return { signalProcessor, outreachScheduler };
}
