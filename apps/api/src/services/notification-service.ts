import express from 'express';
import { Pool } from 'pg';
import { logger } from '@apent/common';

export interface NotificationService {
  sendNotification(options: {
    recipientId: string;
    recipientEmail?: string;
    type: string;
    title: string;
    message: string;
    data?: any;
    channel?: 'email' | 'sms' | 'push' | 'slack';
    priority?: number;
  }): Promise<void>;

  sendBulkNotifications(notifications: Array<{
    recipientId: string;
    recipientEmail?: string;
    type: string;
    title: string;
    message: string;
    data?: any;
    channel?: 'email' | 'sms' | 'push' | 'slack';
    priority?: number;
  }>): Promise<void>;
}

export class DefaultNotificationService implements NotificationService {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  async sendNotification(options: {
    recipientId: string;
    recipientEmail?: string;
    type: string;
    title: string;
    message: string;
    data?: any;
    channel?: 'email' | 'sms' | 'push' | 'slack';
    priority?: number;
  }): Promise<void> {
    try {
      const {
        recipientId,
        recipientEmail,
        type,
        title,
        message,
        data = {},
        channel = 'email',
        priority = 5
      } = options;

      const query = `
        INSERT INTO feedback_notifications (
          recipient_id, recipient_email, notification_type, title, message,
          data, channel, priority, scheduled_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
      `;

      await this.pool.query(query, [
        recipientId,
        recipientEmail,
        type,
        title,
        message,
        JSON.stringify(data),
        channel,
        priority
      ]);

      logger.info(`Notification queued for ${recipientId}`, {
        type,
        channel,
        priority
      });

      // In a real implementation, you would trigger the actual notification
      // sending here (email service, SMS service, etc.)
      this.processNotificationAsync(options);

    } catch (error) {
      logger.error('Failed to queue notification:', error);
      throw new Error('Failed to queue notification');
    }
  }

  async sendBulkNotifications(notifications: Array<{
    recipientId: string;
    recipientEmail?: string;
    type: string;
    title: string;
    message: string;
    data?: any;
    channel?: 'email' | 'sms' | 'push' | 'slack';
    priority?: number;
  }>): Promise<void> {
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');

      for (const notification of notifications) {
        const {
          recipientId,
          recipientEmail,
          type,
          title,
          message,
          data = {},
          channel = 'email',
          priority = 5
        } = notification;

        const query = `
          INSERT INTO feedback_notifications (
            recipient_id, recipient_email, notification_type, title, message,
            data, channel, priority, scheduled_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
        `;

        await client.query(query, [
          recipientId,
          recipientEmail,
          type,
          title,
          message,
          JSON.stringify(data),
          channel,
          priority
        ]);
      }

      await client.query('COMMIT');

      logger.info(`Bulk notifications queued: ${notifications.length} items`);

      // Process notifications asynchronously
      notifications.forEach(notification => {
        this.processNotificationAsync(notification);
      });

    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Failed to queue bulk notifications:', error);
      throw new Error('Failed to queue bulk notifications');
    } finally {
      client.release();
    }
  }

  private async processNotificationAsync(options: {
    recipientId: string;
    recipientEmail?: string;
    type: string;
    title: string;
    message: string;
    data?: any;
    channel?: 'email' | 'sms' | 'push' | 'slack';
    priority?: number;
  }): Promise<void> {
    // This would be implemented to actually send notifications
    // For now, we'll just simulate the process
    setTimeout(async () => {
      try {
        logger.info(`Processing notification for ${options.recipientId}`, {
          type: options.type,
          channel: options.channel
        });

        // Simulate notification sending (replace with actual implementation)
        await this.simulateNotificationSending(options);

        // Update notification status
        await this.updateNotificationStatus(options.recipientId, options.type, 'sent');

      } catch (error) {
        logger.error('Failed to process notification:', error);
        await this.updateNotificationStatus(options.recipientId, options.type, 'failed', error.message);
      }
    }, 1000); // Process after 1 second delay
  }

  private async simulateNotificationSending(options: {
    recipientId: string;
    recipientEmail?: string;
    type: string;
    title: string;
    message: string;
    channel?: string;
  }): Promise<void> {
    // Simulate different notification channels
    switch (options.channel) {
      case 'email':
        logger.info(`📧 Email sent to ${options.recipientEmail || options.recipientId}`, {
          subject: options.title,
          preview: options.message.substring(0, 50) + '...'
        });
        break;

      case 'sms':
        logger.info(`📱 SMS sent to ${options.recipientId}`, {
          message: options.message.substring(0, 160)
        });
        break;

      case 'push':
        logger.info(`🔔 Push notification sent to ${options.recipientId}`, {
          title: options.title
        });
        break;

      case 'slack':
        logger.info(`💬 Slack message sent to ${options.recipientId}`, {
          title: options.title
        });
        break;

      default:
        logger.info(`📢 Generic notification sent to ${options.recipientId}`);
    }
  }

  private async updateNotificationStatus(
    recipientId: string, 
    type: string, 
    status: 'sent' | 'failed', 
    errorMessage?: string
  ): Promise<void> {
    try {
      const query = `
        UPDATE feedback_notifications 
        SET status = $3, sent_at = NOW(), error_message = $4, attempts = attempts + 1
        WHERE recipient_id = $1 AND notification_type = $2 AND status = 'pending'
      `;

      await this.pool.query(query, [recipientId, type, status, errorMessage]);
    } catch (error) {
      logger.error('Failed to update notification status:', error);
    }
  }

  async getNotificationHistory(recipientId: string, limit: number = 50): Promise<any[]> {
    try {
      const query = `
        SELECT 
          notification_type,
          title,
          message,
          channel,
          status,
          scheduled_at,
          sent_at,
          error_message,
          attempts
        FROM feedback_notifications
        WHERE recipient_id = $1
        ORDER BY scheduled_at DESC
        LIMIT $2
      `;

      const result = await this.pool.query(query, [recipientId, limit]);
      return result.rows;
    } catch (error) {
      logger.error('Failed to get notification history:', error);
      throw new Error('Failed to get notification history');
    }
  }

  async getNotificationStats(days: number = 30): Promise<any> {
    try {
      const query = `
        SELECT 
          channel,
          status,
          COUNT(*) as count,
          DATE_TRUNC('day', scheduled_at) as date
        FROM feedback_notifications
        WHERE scheduled_at >= NOW() - INTERVAL '${days} days'
        GROUP BY channel, status, DATE_TRUNC('day', scheduled_at)
        ORDER BY date DESC
      `;

      const result = await this.pool.query(query);
      
      const stats = {
        total: 0,
        byChannel: {} as Record<string, number>,
        byStatus: {} as Record<string, number>,
        byDate: {} as Record<string, Record<string, number>>
      };

      result.rows.forEach(row => {
        stats.total += parseInt(row.count);
        
        if (!stats.byChannel[row.channel]) {
          stats.byChannel[row.channel] = 0;
        }
        stats.byChannel[row.channel] += parseInt(row.count);

        if (!stats.byStatus[row.status]) {
          stats.byStatus[row.status] = 0;
        }
        stats.byStatus[row.status] += parseInt(row.count);

        const dateKey = row.date.toISOString().split('T')[0];
        if (!stats.byDate[dateKey]) {
          stats.byDate[dateKey] = {};
        }
        if (!stats.byDate[dateKey][row.status]) {
          stats.byDate[dateKey][row.status] = 0;
        }
        stats.byDate[dateKey][row.status] += parseInt(row.count);
      });

      return stats;
    } catch (error) {
      logger.error('Failed to get notification stats:', error);
      throw new Error('Failed to get notification stats');
    }
  }
}
