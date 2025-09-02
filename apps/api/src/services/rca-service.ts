import { Pool } from 'pg';
import { Feedback, FeedbackAnalysis, RCATicket } from '@apent/shared/src/types/feedback';
import { logger } from '@apent/common';
import { NotificationService, DefaultNotificationService } from './notification-service';

export class RCAService {
  private db: Pool;
  private notificationService: NotificationService;

  constructor() {
    this.db = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });
    this.notificationService = new DefaultNotificationService(this.db);
  }

  /**
   * Create an RCA ticket from feedback
   */
  async createRCATicket(feedback: Feedback, analysis: FeedbackAnalysis): Promise<RCATicket> {
    try {
      // Check if similar RCA ticket already exists
      const existingTicket = await this.findSimilarTicket(feedback, analysis);
      
      if (existingTicket) {
        // Link feedback to existing ticket
        await this.linkFeedbackToTicket(existingTicket.id, feedback.id);
        return existingTicket;
      }

      // Create new RCA ticket
      const ticketId = `rca_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      const ticket: RCATicket = {
        id: ticketId,
        feedbackId: feedback.id,
        title: this.generateTicketTitle(feedback, analysis),
        description: this.generateTicketDescription(feedback, analysis),
        status: 'open',
        createdAt: new Date(),
        updatedAt: new Date(),
        relatedFeedback: [feedback.id]
      };

      // Assign ticket based on category and priority
      ticket.assignee = await this.assignTicket(feedback, analysis);

      await this.storeRCATicket(ticket);

      // Send notifications to assigned team
      await this.notificationService.notifyRCATicketCreated(ticket, feedback);

      logger.info('RCA ticket created successfully', { 
        ticketId: ticket.id, 
        feedbackId: feedback.id,
        assignee: ticket.assignee
      });

      return ticket;

    } catch (error) {
      logger.error('Error creating RCA ticket:', error);
      throw error;
    }
  }

  /**
   * Update RCA ticket status and resolution
   */
  async updateRCATicket(
    ticketId: string, 
    updates: Partial<RCATicket>,
    updatedBy: string
  ): Promise<RCATicket> {
    const client = await this.db.connect();
    
    try {
      await client.query('BEGIN');

      const updateQuery = `
        UPDATE rca_tickets 
        SET 
          title = COALESCE($2, title),
          description = COALESCE($3, description),
          root_cause = COALESCE($4, root_cause),
          resolution = COALESCE($5, resolution),
          status = COALESCE($6, status),
          assignee = COALESCE($7, assignee),
          updated_at = NOW(),
          updated_by = $8
        WHERE id = $1
        RETURNING *
      `;

      const result = await client.query(updateQuery, [
        ticketId,
        updates.title,
        updates.description,
        updates.rootCause,
        updates.resolution,
        updates.status,
        updates.assignee,
        updatedBy
      ]);

      if (result.rows.length === 0) {
        throw new Error('RCA ticket not found');
      }

      const updatedTicket = result.rows[0];

      // Log status change
      await client.query(`
        INSERT INTO rca_ticket_history (
          ticket_id, changed_by, change_type, old_value, new_value, created_at
        ) VALUES ($1, $2, $3, $4, $5, NOW())
      `, [
        ticketId,
        updatedBy,
        'status_change',
        updates.status ? 'previous_status' : null, // In production, fetch current status first
        updates.status,
      ]);

      await client.query('COMMIT');

      // Send notifications for status changes
      if (updates.status && ['resolved', 'closed'].includes(updates.status)) {
        await this.notificationService.notifyRCAResolution(updatedTicket);
      }

      return updatedTicket;

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Get RCA tickets with filtering and pagination
   */
  async getRCATickets(options: {
    status?: string;
    assignee?: string;
    priority?: string;
    page: number;
    limit: number;
  }): Promise<{
    tickets: RCATicket[];
    total: number;
    hasMore: boolean;
  }> {
    let whereClause = 'WHERE 1=1';
    let queryParams: any[] = [];
    let paramIndex = 1;

    if (options.status) {
      whereClause += ` AND status = $${paramIndex}`;
      queryParams.push(options.status);
      paramIndex++;
    }

    if (options.assignee) {
      whereClause += ` AND assignee = $${paramIndex}`;
      queryParams.push(options.assignee);
      paramIndex++;
    }

    const offset = (options.page - 1) * options.limit;

    const query = `
      SELECT 
        rt.*,
        COUNT(rtf.feedback_id) as related_feedback_count,
        fa.business_impact,
        fa.priority as analysis_priority
      FROM rca_tickets rt
      LEFT JOIN rca_ticket_feedback rtf ON rt.id = rtf.ticket_id
      LEFT JOIN feedback f ON rt.feedback_id = f.id
      LEFT JOIN feedback_analysis fa ON f.id = fa.feedback_id
      ${whereClause}
      GROUP BY rt.id, fa.business_impact, fa.priority
      ORDER BY 
        CASE 
          WHEN rt.status = 'open' THEN 1
          WHEN rt.status = 'investigating' THEN 2
          ELSE 3
        END,
        fa.business_impact DESC,
        rt.created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    queryParams.push(options.limit, offset);

    const [ticketsResult, countResult] = await Promise.all([
      this.db.query(query, queryParams),
      this.db.query(`SELECT COUNT(*) FROM rca_tickets rt ${whereClause}`, queryParams.slice(0, -2))
    ]);

    const total = parseInt(countResult.rows[0].count);
    const hasMore = offset + options.limit < total;

    return {
      tickets: ticketsResult.rows,
      total,
      hasMore
    };
  }

  /**
   * Get RCA analytics and metrics
   */
  async getRCAAnalytics(timeframe: string = '30d'): Promise<any> {
    const timeframeMap = {
      '7d': '7 days',
      '30d': '30 days',
      '90d': '90 days'
    };

    const interval = timeframeMap[timeframe] || '30 days';

    const queries = {
      overview: `
        SELECT 
          COUNT(*) as total_tickets,
          COUNT(CASE WHEN status = 'open' THEN 1 END) as open_tickets,
          COUNT(CASE WHEN status = 'investigating' THEN 1 END) as investigating_tickets,
          COUNT(CASE WHEN status = 'resolved' THEN 1 END) as resolved_tickets,
          COUNT(CASE WHEN status = 'closed' THEN 1 END) as closed_tickets,
          AVG(EXTRACT(EPOCH FROM (resolved_at - created_at))/3600) as avg_resolution_hours
        FROM rca_tickets
        WHERE created_at >= NOW() - INTERVAL '${interval}'
      `,

      byCategory: `
        SELECT 
          fa.category,
          COUNT(*) as ticket_count,
          AVG(EXTRACT(EPOCH FROM (COALESCE(rt.resolved_at, NOW()) - rt.created_at))/3600) as avg_time_hours
        FROM rca_tickets rt
        JOIN feedback f ON rt.feedback_id = f.id
        JOIN feedback_analysis fa ON f.id = fa.feedback_id
        WHERE rt.created_at >= NOW() - INTERVAL '${interval}'
        GROUP BY fa.category
        ORDER BY ticket_count DESC
      `,

      byImpact: `
        SELECT 
          fa.business_impact,
          COUNT(*) as ticket_count,
          COUNT(CASE WHEN rt.status IN ('resolved', 'closed') THEN 1 END) as resolved_count
        FROM rca_tickets rt
        JOIN feedback f ON rt.feedback_id = f.id
        JOIN feedback_analysis fa ON f.id = fa.feedback_id
        WHERE rt.created_at >= NOW() - INTERVAL '${interval}'
        GROUP BY fa.business_impact
        ORDER BY 
          CASE fa.business_impact 
            WHEN 'critical' THEN 1
            WHEN 'high' THEN 2
            WHEN 'medium' THEN 3
            WHEN 'low' THEN 4
          END
      `,

      topIssues: `
        SELECT 
          rt.title,
          COUNT(rtf.feedback_id) as related_feedback_count,
          rt.status,
          rt.assignee,
          fa.business_impact,
          rt.created_at
        FROM rca_tickets rt
        LEFT JOIN rca_ticket_feedback rtf ON rt.id = rtf.ticket_id
        JOIN feedback f ON rt.feedback_id = f.id
        JOIN feedback_analysis fa ON f.id = fa.feedback_id
        WHERE rt.created_at >= NOW() - INTERVAL '${interval}'
        GROUP BY rt.id, rt.title, rt.status, rt.assignee, fa.business_impact, rt.created_at
        ORDER BY related_feedback_count DESC, fa.business_impact DESC
        LIMIT 10
      `
    };

    const [overview, byCategory, byImpact, topIssues] = await Promise.all([
      this.db.query(queries.overview),
      this.db.query(queries.byCategory),
      this.db.query(queries.byImpact),
      this.db.query(queries.topIssues)
    ]);

    return {
      overview: overview.rows[0],
      byCategory: byCategory.rows,
      byImpact: byImpact.rows,
      topIssues: topIssues.rows,
      timeframe,
      generatedAt: new Date().toISOString()
    };
  }

  /**
   * Link additional feedback to an existing RCA ticket
   */
  async linkFeedbackToTicket(ticketId: string, feedbackId: string): Promise<void> {
    await this.db.query(`
      INSERT INTO rca_ticket_feedback (ticket_id, feedback_id, linked_at)
      VALUES ($1, $2, NOW())
      ON CONFLICT (ticket_id, feedback_id) DO NOTHING
    `, [ticketId, feedbackId]);

    // Update ticket's related feedback array
    await this.db.query(`
      UPDATE rca_tickets 
      SET 
        related_feedback = array_append(
          COALESCE(related_feedback, ARRAY[]::varchar[]), 
          $2
        ),
        updated_at = NOW()
      WHERE id = $1 
        AND NOT ($2 = ANY(COALESCE(related_feedback, ARRAY[]::varchar[])))
    `, [ticketId, feedbackId]);

    logger.info('Feedback linked to RCA ticket', { ticketId, feedbackId });
  }

  // Private helper methods

  private async findSimilarTicket(feedback: Feedback, analysis: FeedbackAnalysis): Promise<RCATicket | null> {
    // Look for tickets with similar keywords and context within the last 30 days
    const query = `
      SELECT rt.*
      FROM rca_tickets rt
      JOIN feedback f ON rt.feedback_id = f.id
      JOIN feedback_analysis fa ON f.id = fa.feedback_id
      WHERE rt.status IN ('open', 'investigating')
        AND rt.created_at >= NOW() - INTERVAL '30 days'
        AND f.context->>'feature' = $1
        AND fa.category = $2
        AND fa.keywords && $3
      ORDER BY rt.created_at DESC
      LIMIT 1
    `;

    const result = await this.db.query(query, [
      feedback.context.feature,
      analysis.category,
      JSON.stringify(analysis.keywords)
    ]);

    return result.rows.length > 0 ? result.rows[0] : null;
  }

  private generateTicketTitle(feedback: Feedback, analysis: FeedbackAnalysis): string {
    if ('title' in feedback && feedback.title) {
      return `[${analysis.category.toUpperCase()}] ${feedback.title}`;
    }

    if (feedback.type === 'bug') {
      return `[BUG] Issue in ${feedback.context.feature} - ${feedback.page}`;
    }

    if (feedback.type === 'quick' && (feedback as any).rating === 'thumbs_down') {
      return `[ISSUE] User dissatisfaction in ${feedback.context.feature}`;
    }

    return `[${analysis.category.toUpperCase()}] Issue reported in ${feedback.context.feature}`;
  }

  private generateTicketDescription(feedback: Feedback, analysis: FeedbackAnalysis): string {
    let description = `**Feedback Type:** ${feedback.type}\n`;
    description += `**Page:** ${feedback.page}\n`;
    description += `**Feature:** ${feedback.context.feature}\n`;
    description += `**User:** ${feedback.userId}\n`;
    description += `**Timestamp:** ${feedback.timestamp.toISOString()}\n\n`;

    if ('description' in feedback && feedback.description) {
      description += `**User Description:**\n${feedback.description}\n\n`;
    }

    if ('stepsToReproduce' in feedback && feedback.stepsToReproduce) {
      description += `**Steps to Reproduce:**\n`;
      feedback.stepsToReproduce.forEach((step, index) => {
        description += `${index + 1}. ${step}\n`;
      });
      description += '\n';
    }

    if ('expectedBehavior' in feedback && feedback.expectedBehavior) {
      description += `**Expected Behavior:** ${feedback.expectedBehavior}\n\n`;
    }

    if ('actualBehavior' in feedback && feedback.actualBehavior) {
      description += `**Actual Behavior:** ${feedback.actualBehavior}\n\n`;
    }

    description += `**Analysis:**\n`;
    description += `- Sentiment: ${analysis.sentiment} (${(analysis.confidence * 100).toFixed(1)}% confidence)\n`;
    description += `- Category: ${analysis.category}\n`;
    description += `- Business Impact: ${analysis.businessImpact}\n`;
    description += `- Priority Score: ${analysis.priority}\n`;
    description += `- Keywords: ${analysis.keywords.join(', ')}\n`;

    return description;
  }

  private async assignTicket(feedback: Feedback, analysis: FeedbackAnalysis): Promise<string> {
    // Rule-based assignment - can be enhanced with ML models
    
    // Critical issues go to senior engineers
    if (analysis.businessImpact === 'critical') {
      return await this.getAssignee('senior_engineer', feedback.context.feature);
    }

    // Bug reports go to QA team first, then developers
    if (feedback.type === 'bug') {
      return await this.getAssignee('qa_engineer', feedback.context.feature);
    }

    // Performance issues go to backend team
    if (analysis.category === 'performance') {
      return await this.getAssignee('backend_engineer', feedback.context.feature);
    }

    // UI/UX issues go to frontend team
    if (analysis.category === 'usability' || analysis.subcategory === 'ui') {
      return await this.getAssignee('frontend_engineer', feedback.context.feature);
    }

    // Default to product manager for feature-related feedback
    return await this.getAssignee('product_manager', feedback.context.feature);
  }

  private async getAssignee(role: string, feature: string): Promise<string> {
    // In production, this would query user management system
    // For now, return a default based on role and feature
    
    const assignments = {
      'senior_engineer': 'senior.engineer@apent.com',
      'qa_engineer': 'qa.engineer@apent.com', 
      'backend_engineer': 'backend.engineer@apent.com',
      'frontend_engineer': 'frontend.engineer@apent.com',
      'product_manager': 'product.manager@apent.com'
    };

    return assignments[role] || assignments['product_manager'];
  }

  private async storeRCATicket(ticket: RCATicket): Promise<void> {
    const query = `
      INSERT INTO rca_tickets (
        id, feedback_id, title, description, status, assignee, 
        related_feedback, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    `;

    await this.db.query(query, [
      ticket.id,
      ticket.feedbackId,
      ticket.title,
      ticket.description,
      ticket.status,
      ticket.assignee,
      JSON.stringify(ticket.relatedFeedback),
      ticket.createdAt,
      ticket.updatedAt
    ]);

    // Create initial link between ticket and feedback
    await this.linkFeedbackToTicket(ticket.id, ticket.feedbackId);
  }
}

export { RCAService };
