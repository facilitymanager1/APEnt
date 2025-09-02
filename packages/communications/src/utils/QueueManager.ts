import { BaseMessage, DeliveryStatus, CommunicationConfig } from '../types';

// Temporary logger implementation until @apent/common is available
const logger = {
  info: (message: string, meta?: any) => console.log(`[INFO] ${message}`, meta || ''),
  debug: (message: string, meta?: any) => console.log(`[DEBUG] ${message}`, meta || ''),
  warn: (message: string, meta?: any) => console.warn(`[WARN] ${message}`, meta || ''),
  error: (message: string, meta?: any) => console.error(`[ERROR] ${message}`, meta || '')
};

/**
 * Queue Manager for handling message processing
 * Uses Bull queues with Redis for message delivery management
 */
export class QueueManager {
  private config: CommunicationConfig['queue'];
  private queues: Map<string, any> = new Map();

  constructor(config: CommunicationConfig['queue']) {
    this.config = config;
  }

  // ============================================================================
  // QUEUE INITIALIZATION
  // ============================================================================

  /**
   * Initialize message queues
   */
  async initializeQueues(): Promise<void> {
    try {
      // For now, we'll use simple in-memory queues
      // In production, this would use Bull with Redis

      const queueNames = ['whatsapp', 'sms', 'email', 'retry', 'failed'];
      
      for (const queueName of queueNames) {
        this.queues.set(queueName, new SimpleQueue(queueName));
      }

      logger.info('Queues initialized', { queueCount: this.queues.size });
    } catch (error) {
      logger.error('Failed to initialize queues', { error });
      throw error;
    }
  }

  // ============================================================================
  // MESSAGE QUEUING
  // ============================================================================

  /**
   * Add message to queue
   */
  async addToQueue(queueName: string, message: BaseMessage, options: any = {}): Promise<string> {
    const queue = this.queues.get(queueName);
    
    if (!queue) {
      throw new Error(`Queue not found: ${queueName}`);
    }

    const jobId = `${message.id}_${Date.now()}`;
    
    await queue.add(jobId, {
      message,
      options,
      attempts: 0,
      maxAttempts: message.maxRetries || 3
    });

    logger.debug('Message added to queue', {
      queueName,
      messageId: message.id,
      jobId
    });

    return jobId;
  }

  /**
   * Add message with delay
   */
  async addDelayedMessage(
    queueName: string, 
    message: BaseMessage, 
    delayMs: number
  ): Promise<string> {
    return this.addToQueue(queueName, message, { delay: delayMs });
  }

  /**
   * Add message with priority
   */
  async addPriorityMessage(
    queueName: string, 
    message: BaseMessage, 
    priority: number
  ): Promise<string> {
    return this.addToQueue(queueName, message, { priority });
  }

  // ============================================================================
  // QUEUE PROCESSING
  // ============================================================================

  /**
   * Process queue with handler function
   */
  async processQueue(
    queueName: string, 
    handler: (message: BaseMessage) => Promise<DeliveryStatus>
  ): Promise<void> {
    const queue = this.queues.get(queueName);
    
    if (!queue) {
      throw new Error(`Queue not found: ${queueName}`);
    }

    queue.process(async (job: any) => {
      const { message, attempts, maxAttempts } = job.data;
      
      try {
        logger.debug('Processing message from queue', {
          queueName,
          messageId: message.id,
          attempt: attempts + 1
        });

        const result = await handler(message);
        
        if (result.status === 'failed' && attempts < maxAttempts - 1) {
          // Retry logic
          await this.addToQueue('retry', message, {
            delay: this.calculateRetryDelay(attempts),
            originalQueue: queueName
          });
        }

        return result;
      } catch (error) {
        logger.error('Queue processing failed', {
          queueName,
          messageId: message.id,
          error: error instanceof Error ? error.message : String(error)
        });

        if (attempts < maxAttempts - 1) {
          throw error; // Will trigger retry
        } else {
          // Max retries exceeded, move to failed queue
          await this.addToQueue('failed', message);
          throw error;
        }
      }
    });
  }

  // ============================================================================
  // QUEUE MONITORING
  // ============================================================================

  /**
   * Get queue stats
   */
  async getQueueStats(queueName: string): Promise<any> {
    const queue = this.queues.get(queueName);
    
    if (!queue) {
      throw new Error(`Queue not found: ${queueName}`);
    }

    return {
      waiting: queue.getWaitingCount(),
      active: queue.getActiveCount(),
      completed: queue.getCompletedCount(),
      failed: queue.getFailedCount(),
      delayed: queue.getDelayedCount()
    };
  }

  /**
   * Get all queue stats
   */
  async getAllQueueStats(): Promise<Record<string, any>> {
    const stats: Record<string, any> = {};
    
    for (const queueName of this.queues.keys()) {
      stats[queueName] = await this.getQueueStats(queueName);
    }

    return stats;
  }

  /**
   * Get failed jobs
   */
  async getFailedJobs(queueName: string, limit = 50): Promise<any[]> {
    const queue = this.queues.get(queueName);
    
    if (!queue) {
      return [];
    }

    return queue.getFailedJobs(limit);
  }

  // ============================================================================
  // QUEUE MANAGEMENT
  // ============================================================================

  /**
   * Clear queue
   */
  async clearQueue(queueName: string): Promise<void> {
    const queue = this.queues.get(queueName);
    
    if (queue) {
      await queue.empty();
      logger.info('Queue cleared', { queueName });
    }
  }

  /**
   * Pause queue
   */
  async pauseQueue(queueName: string): Promise<void> {
    const queue = this.queues.get(queueName);
    
    if (queue) {
      await queue.pause();
      logger.info('Queue paused', { queueName });
    }
  }

  /**
   * Resume queue
   */
  async resumeQueue(queueName: string): Promise<void> {
    const queue = this.queues.get(queueName);
    
    if (queue) {
      await queue.resume();
      logger.info('Queue resumed', { queueName });
    }
  }

  // ============================================================================
  // UTILITY METHODS
  // ============================================================================

  /**
   * Calculate retry delay with exponential backoff
   */
  private calculateRetryDelay(attempts: number): number {
    const baseDelay = 1000; // 1 second
    const maxDelay = 300000; // 5 minutes
    
    const delay = Math.min(baseDelay * Math.pow(2, attempts), maxDelay);
    return delay;
  }

  /**
   * Close all queues
   */
  async close(): Promise<void> {
    for (const queue of this.queues.values()) {
      await queue.close();
    }
    
    this.queues.clear();
    logger.info('All queues closed');
  }
}

/**
 * Simple in-memory queue implementation
 * This would be replaced with Bull/Redis in production
 */
class SimpleQueue {
  private name: string;
  private jobs: any[] = [];
  private activeJobs: any[] = [];
  private completedJobs: any[] = [];
  private failedJobs: any[] = [];
  private delayedJobs: any[] = [];
  private paused = false;
  private processing = false;

  constructor(name: string) {
    this.name = name;
  }

  async add(id: string, data: any, options: any = {}): Promise<void> {
    const job = {
      id,
      data,
      options,
      addedAt: new Date(),
      ...options
    };

    if (options.delay) {
      this.delayedJobs.push(job);
      setTimeout(() => {
        this.delayedJobs = this.delayedJobs.filter(j => j.id !== id);
        this.jobs.push(job);
        this.processNext();
      }, options.delay);
    } else {
      this.jobs.push(job);
      this.processNext();
    }
  }

  process(handler: (job: any) => Promise<any>): void {
    this.processNext = async () => {
      if (this.paused || this.processing || this.jobs.length === 0) {
        return;
      }

      this.processing = true;
      const job = this.jobs.shift();
      
      if (job) {
        this.activeJobs.push(job);
        
        try {
          const result = await handler(job);
          this.activeJobs = this.activeJobs.filter(j => j.id !== job.id);
          this.completedJobs.push({ ...job, result, completedAt: new Date() });
        } catch (error) {
          this.activeJobs = this.activeJobs.filter(j => j.id !== job.id);
          this.failedJobs.push({ ...job, error, failedAt: new Date() });
        }
      }

      this.processing = false;
      
      // Process next job if available
      if (this.jobs.length > 0) {
        setImmediate(() => this.processNext());
      }
    };
  }

  private processNext: () => Promise<void> = async () => {};

  getWaitingCount(): number {
    return this.jobs.length;
  }

  getActiveCount(): number {
    return this.activeJobs.length;
  }

  getCompletedCount(): number {
    return this.completedJobs.length;
  }

  getFailedCount(): number {
    return this.failedJobs.length;
  }

  getDelayedCount(): number {
    return this.delayedJobs.length;
  }

  getFailedJobs(limit: number): any[] {
    return this.failedJobs.slice(-limit);
  }

  async empty(): Promise<void> {
    this.jobs.length = 0;
    this.delayedJobs.length = 0;
  }

  async pause(): Promise<void> {
    this.paused = true;
  }

  async resume(): Promise<void> {
    this.paused = false;
    this.processNext();
  }

  async close(): Promise<void> {
    this.paused = true;
    this.jobs.length = 0;
    this.activeJobs.length = 0;
    this.delayedJobs.length = 0;
  }
}
