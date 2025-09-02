import express from 'express';
import { Pool } from 'pg';
import { FeedbackProcessor } from './services/feedback-processor';
import { RCAService } from './services/rca-service';
import { BacklogService } from './services/backlog-service';
import { DefaultNotificationService } from './services/notification-service';
import { DefaultSentimentAnalysisService } from './services/sentiment-analysis-service';
import feedbackRoutes from './routes/feedback';
import { logger } from '@apent/common';

export interface FeedbackSystemConfig {
  databaseUrl: string;
  enableNotifications: boolean;
  enableSentimentAnalysis: boolean;
  autoCreateRCATickets: boolean;
  autoCreateBacklogItems: boolean;
}

export class FeedbackSystem {
  private pool: Pool;
  private feedbackProcessor: FeedbackProcessor;
  private rcaService: RCAService;
  private backlogService: BacklogService;
  private notificationService: DefaultNotificationService;
  private sentimentAnalysisService: DefaultSentimentAnalysisService;
  private config: FeedbackSystemConfig;

  constructor(config: FeedbackSystemConfig) {
    this.config = config;
    
    // Initialize database connection pool
    this.pool = new Pool({
      connectionString: config.databaseUrl,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });

    // Initialize services
    this.sentimentAnalysisService = new DefaultSentimentAnalysisService();
    this.notificationService = new DefaultNotificationService(this.pool);
    this.feedbackProcessor = new FeedbackProcessor();
    this.rcaService = new RCAService();
    this.backlogService = new BacklogService();

    logger.info('Feedback system initialized', {
      enableNotifications: config.enableNotifications,
      enableSentimentAnalysis: config.enableSentimentAnalysis,
      autoCreateRCATickets: config.autoCreateRCATickets,
      autoCreateBacklogItems: config.autoCreateBacklogItems
    });
  }

  /**
   * Initialize the feedback system by creating database tables
   */
  async initialize(): Promise<void> {
    try {
      await this.createDatabaseTables();
      logger.info('Feedback system database tables created/verified');
    } catch (error) {
      logger.error('Failed to initialize feedback system database:', error);
      throw error;
    }
  }

  /**
   * Process feedback through the complete pipeline
   */
  async processFeedback(feedback: any): Promise<{
    feedbackId: string;
    analysisId?: number;
    rcaTicketId?: string;
    backlogItemId?: string;
    notifications?: number;
  }> {
    const results: any = {};

    try {
      // Step 1: Store feedback
      const feedbackId = await this.feedbackProcessor.storeFeedback(feedback);
      results.feedbackId = feedbackId;

      // Step 2: Analyze feedback (if enabled)
      if (this.config.enableSentimentAnalysis) {
        const analysis = await this.feedbackProcessor.analyzeFeedback(feedbackId);
        results.analysisId = analysis.id;

        // Step 3: Auto-create RCA tickets for critical issues
        if (this.config.autoCreateRCATickets && this.shouldCreateRCATicket(analysis)) {
          const rcaTicket = await this.rcaService.createRCATicket({
            feedbackId,
            title: this.generateRCATitle(feedback, analysis),
            description: this.generateRCADescription(feedback, analysis),
            priority: this.mapAnalysisPriorityToRCAPriority(analysis.businessImpact)
          });
          results.rcaTicketId = rcaTicket.id;

          // Notify relevant team members
          if (this.config.enableNotifications) {
            await this.notifyRCATeam(rcaTicket, feedback);
            results.notifications = (results.notifications || 0) + 1;
          }
        }

        // Step 4: Auto-create backlog items for feature requests
        if (this.config.autoCreateBacklogItems && this.shouldCreateBacklogItem(analysis, feedback)) {
          const backlogItem = await this.backlogService.createOrUpdateBacklogItem({
            feedbackIds: [feedbackId],
            title: this.generateBacklogTitle(feedback),
            description: this.generateBacklogDescription(feedback, analysis),
            type: this.mapFeedbackTypeToBacklogType(feedback.type),
            businessValue: this.calculateBusinessValue(analysis, feedback),
            userImpact: this.calculateUserImpact(analysis, feedback)
          });
          results.backlogItemId = backlogItem.id;
        }
      }

      // Step 5: Send acknowledgment notification
      if (this.config.enableNotifications && feedback.userId) {
        await this.notificationService.sendNotification({
          recipientId: feedback.userId,
          recipientEmail: feedback.userEmail,
          type: 'feedback_acknowledgment',
          title: 'Thank you for your feedback!',
          message: 'We have received your feedback and will review it shortly.',
          data: { feedbackId, type: feedback.type },
          priority: 3
        });
        results.notifications = (results.notifications || 0) + 1;
      }

      logger.info('Feedback processed successfully', {
        feedbackId,
        ...results
      });

      return results;

    } catch (error) {
      logger.error('Failed to process feedback:', error, {
        feedbackId: results.feedbackId,
        feedback: { type: feedback.type, page: feedback.page }
      });
      throw error;
    }
  }

  /**
   * Get comprehensive feedback analytics
   */
  async getAnalytics(timeRange: string = '30d'): Promise<any> {
    try {
      const [
        feedbackAnalytics,
        rcaAnalytics,
        backlogAnalytics,
        notificationStats
      ] = await Promise.all([
        this.feedbackProcessor.getAnalytics(timeRange),
        this.rcaService.getRCAAnalytics(timeRange),
        this.backlogService.getBacklogAnalytics(timeRange),
        this.config.enableNotifications ? this.notificationService.getNotificationStats(30) : null
      ]);

      return {
        feedback: feedbackAnalytics,
        rca: rcaAnalytics,
        backlog: backlogAnalytics,
        notifications: notificationStats
      };
    } catch (error) {
      logger.error('Failed to get feedback analytics:', error);
      throw error;
    }
  }

  /**
   * Set up Express routes for feedback system
   */
  setupRoutes(app: express.Application): void {
    // Use the feedback routes
    app.use('/api/feedback', feedbackRoutes);
    
    // Add additional routes for system analytics and admin functions
    app.get('/api/feedback-system/analytics', async (req, res) => {
      try {
        const analytics = await this.getAnalytics(req.query.timeRange as string);
        res.json(analytics);
      } catch (error) {
        logger.error('Failed to get system analytics:', error);
        res.status(500).json({ error: 'Failed to get analytics' });
      }
    });

    app.get('/api/feedback-system/health', async (req, res) => {
      try {
        // Check database connection
        await this.pool.query('SELECT 1');
        
        res.json({
          status: 'healthy',
          timestamp: new Date().toISOString(),
          services: {
            database: 'connected',
            feedbackProcessor: 'running',
            rcaService: 'running',
            backlogService: 'running',
            notifications: this.config.enableNotifications ? 'enabled' : 'disabled',
            sentimentAnalysis: this.config.enableSentimentAnalysis ? 'enabled' : 'disabled'
          }
        });
      } catch (error) {
        res.status(503).json({
          status: 'unhealthy',
          error: error.message,
          timestamp: new Date().toISOString()
        });
      }
    });

    logger.info('Feedback system routes configured');
  }

  /**
   * Clean shutdown
   */
  async shutdown(): Promise<void> {
    try {
      await this.pool.end();
      logger.info('Feedback system shutdown completed');
    } catch (error) {
      logger.error('Error during feedback system shutdown:', error);
    }
  }

  // Private helper methods

  private async createDatabaseTables(): Promise<void> {
    // This would typically read from a SQL file or run migrations
    // For now, we'll assume the tables exist or need to be created manually
    const client = await this.pool.connect();
    try {
      // Check if feedback table exists
      const result = await client.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'public' AND table_name = 'feedback'
        )
      `);
      
      if (!result.rows[0].exists) {
        logger.warn('Feedback tables do not exist. Please run the database schema migration.');
        // In a real implementation, you might run the schema creation here
      }
    } finally {
      client.release();
    }
  }

  private shouldCreateRCATicket(analysis: any): boolean {
    return analysis.businessImpact === 'high' || analysis.businessImpact === 'critical' ||
           (analysis.sentiment === 'negative' && analysis.confidence > 0.8);
  }

  private shouldCreateBacklogItem(analysis: any, feedback: any): boolean {
    return feedback.type === 'feature' || 
           (feedback.type === 'detailed' && analysis.category === 'functionality') ||
           (analysis.businessImpact === 'medium' || analysis.businessImpact === 'high');
  }

  private generateRCATitle(feedback: any, analysis: any): string {
    const prefix = analysis.businessImpact === 'critical' ? '[CRITICAL] ' : 
                   analysis.businessImpact === 'high' ? '[HIGH] ' : '';
    return `${prefix}${feedback.title || `${feedback.type} issue on ${feedback.page}`}`;
  }

  private generateRCADescription(feedback: any, analysis: any): string {
    return `
**Feedback Summary:**
${feedback.description || feedback.rating || 'User reported an issue'}

**Analysis Results:**
- Sentiment: ${analysis.sentiment} (${Math.round(analysis.confidence * 100)}% confidence)
- Category: ${analysis.category}${analysis.subcategory ? ` / ${analysis.subcategory}` : ''}
- Business Impact: ${analysis.businessImpact}
- Keywords: ${analysis.keywords.join(', ')}

**Context:**
- Page: ${feedback.page}
- Feature: ${feedback.context?.feature || 'Unknown'}
- User Agent: ${feedback.userAgent || 'Unknown'}
- Timestamp: ${feedback.timestamp}

**Next Steps:**
1. Investigate the reported issue
2. Identify root cause
3. Develop and test fix
4. Update affected users
    `.trim();
  }

  private generateBacklogTitle(feedback: any): string {
    return feedback.title || `${feedback.type === 'feature' ? 'Feature Request' : 'Improvement'}: ${feedback.page}`;
  }

  private generateBacklogDescription(feedback: any, analysis: any): string {
    return `
**User Request:**
${feedback.description || feedback.userStory || feedback.rating}

**Business Context:**
${feedback.businessValue || 'User-reported improvement opportunity'}

**Analysis:**
- Category: ${analysis.category}
- User Impact: ${analysis.businessImpact}
- Keywords: ${analysis.keywords.join(', ')}

**Acceptance Criteria:**
${feedback.acceptanceCriteria ? JSON.stringify(feedback.acceptanceCriteria, null, 2) : 'To be defined'}

**Source:**
- Feedback ID: Referenced in linked feedback
- Page: ${feedback.page}
- Context: ${feedback.context?.feature || 'General'}
    `.trim();
  }

  private mapAnalysisPriorityToRCAPriority(businessImpact: string): string {
    switch (businessImpact) {
      case 'critical': return 'critical';
      case 'high': return 'high';
      case 'medium': return 'medium';
      case 'low': return 'low';
      default: return 'medium';
    }
  }

  private mapFeedbackTypeToBacklogType(feedbackType: string): string {
    switch (feedbackType) {
      case 'bug': return 'bug';
      case 'feature': return 'feature';
      case 'detailed': return 'enhancement';
      default: return 'enhancement';
    }
  }

  private calculateBusinessValue(analysis: any, feedback: any): number {
    let value = 50; // Base value

    // Adjust based on business impact
    switch (analysis.businessImpact) {
      case 'critical': value = 90; break;
      case 'high': value = 75; break;
      case 'medium': value = 50; break;
      case 'low': value = 25; break;
    }

    // Adjust based on feedback type
    if (feedback.type === 'feature') {
      value += 10;
    }

    // Adjust based on sentiment (negative feedback might indicate revenue risk)
    if (analysis.sentiment === 'negative' && analysis.confidence > 0.7) {
      value += 15;
    }

    return Math.min(100, Math.max(0, value));
  }

  private calculateUserImpact(analysis: any, feedback: any): number {
    let impact = 50; // Base impact

    // Adjust based on category
    const highImpactCategories = ['functionality', 'performance', 'accessibility'];
    if (highImpactCategories.includes(analysis.category)) {
      impact += 20;
    }

    // Adjust based on page (if it's a high-traffic page)
    const highTrafficPages = ['dashboard', 'home', 'login', 'checkout'];
    if (highTrafficPages.some(page => feedback.page.includes(page))) {
      impact += 15;
    }

    return Math.min(100, Math.max(0, impact));
  }

  private async notifyRCATeam(rcaTicket: any, feedback: any): Promise<void> {
    // Notify relevant team members based on category
    const teamNotifications = this.getTeamNotifications(feedback.context?.feature, rcaTicket.priority);
    
    for (const notification of teamNotifications) {
      await this.notificationService.sendNotification({
        recipientId: notification.userId,
        recipientEmail: notification.email,
        type: 'rca_ticket_created',
        title: `New RCA Ticket: ${rcaTicket.title}`,
        message: `A new RCA ticket has been created and assigned to your team. Priority: ${rcaTicket.priority}`,
        data: { 
          rcaTicketId: rcaTicket.id, 
          feedbackId: feedback.id,
          priority: rcaTicket.priority 
        },
        channel: notification.channel || 'email',
        priority: rcaTicket.priority === 'critical' ? 9 : 5
      });
    }
  }

  private getTeamNotifications(feature: string, priority: string): Array<{
    userId: string;
    email: string;
    channel?: string;
  }> {
    // This would typically come from a team configuration or database
    // For now, return mock data
    const notifications = [
      { userId: 'tech-lead-1', email: 'tech.lead@company.com' },
      { userId: 'product-manager-1', email: 'product.manager@company.com' }
    ];

    // Add additional notifications for critical issues
    if (priority === 'critical') {
      notifications.push(
        { userId: 'engineering-director', email: 'engineering.director@company.com' },
        { userId: 'support-team', email: 'support@company.com', channel: 'slack' }
      );
    }

    return notifications;
  }
}

// Export factory function for easy setup
export function createFeedbackSystem(config: Partial<FeedbackSystemConfig> = {}): FeedbackSystem {
  const defaultConfig: FeedbackSystemConfig = {
    databaseUrl: process.env.DATABASE_URL || 'postgresql://localhost/apent_dev',
    enableNotifications: process.env.ENABLE_FEEDBACK_NOTIFICATIONS === 'true',
    enableSentimentAnalysis: process.env.ENABLE_SENTIMENT_ANALYSIS !== 'false', // Default true
    autoCreateRCATickets: process.env.AUTO_CREATE_RCA_TICKETS !== 'false', // Default true
    autoCreateBacklogItems: process.env.AUTO_CREATE_BACKLOG_ITEMS !== 'false', // Default true
  };

  return new FeedbackSystem({ ...defaultConfig, ...config });
}
