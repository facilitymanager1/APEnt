import { Pool } from 'pg';
import { Feedback, FeedbackAnalysis, BacklogItem } from '@apent/shared';
import { logger } from '@apent/common';

export class BacklogService {
  private db: Pool;

  constructor() {
    this.db = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });
  }

  /**
   * Create or update backlog item from feedback
   */
  async createOrUpdateBacklogItem(feedback: Feedback, analysis: FeedbackAnalysis): Promise<BacklogItem> {
    try {
      // Check if similar backlog item exists
      const existingItem = await this.findSimilarBacklogItem(feedback, analysis);
      
      if (existingItem) {
        // Update existing item by linking feedback
        return await this.linkFeedbackToBacklogItem(existingItem.id, feedback.id);
      }

      // Create new backlog item
      const itemId = `backlog_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      const backlogItem: BacklogItem = {
        id: itemId,
        feedbackIds: [feedback.id],
        title: this.generateBacklogTitle(feedback, analysis),
        description: this.generateBacklogDescription(feedback, analysis),
        type: this.determineBacklogType(feedback, analysis),
        priority: this.mapAnalysisPriorityToBacklogPriority(analysis.businessImpact),
        status: 'proposed',
        estimate: this.estimateEffort(feedback, analysis),
        businessValue: this.calculateBusinessValue(feedback, analysis),
        userImpact: this.calculateUserImpact(feedback, analysis),
        createdAt: new Date(),
        updatedAt: new Date()
      };

      await this.storeBacklogItem(backlogItem);

      logger.info('Backlog item created successfully', { 
        itemId: backlogItem.id, 
        feedbackId: feedback.id,
        type: backlogItem.type
      });

      return backlogItem;

    } catch (error) {
      logger.error('Error creating backlog item:', error);
      throw error;
    }
  }

  /**
   * Get backlog items with filtering and prioritization
   */
  async getBacklogItems(options: {
    type?: string;
    status?: string;
    priority?: string;
    sortBy?: 'priority' | 'businessValue' | 'userImpact' | 'createdAt';
    sortOrder?: 'asc' | 'desc';
    page: number;
    limit: number;
  }): Promise<{
    items: BacklogItem[];
    total: number;
    hasMore: boolean;
  }> {
    let whereClause = 'WHERE 1=1';
    let queryParams: any[] = [];
    let paramIndex = 1;

    if (options.type) {
      whereClause += ` AND type = $${paramIndex}`;
      queryParams.push(options.type);
      paramIndex++;
    }

    if (options.status) {
      whereClause += ` AND status = $${paramIndex}`;
      queryParams.push(options.status);
      paramIndex++;
    }

    if (options.priority) {
      whereClause += ` AND priority = $${paramIndex}`;
      queryParams.push(options.priority);
      paramIndex++;
    }

    const sortBy = options.sortBy || 'priority';
    const sortOrder = options.sortOrder || 'desc';
    
    // Custom sorting for priority
    let orderClause;
    if (sortBy === 'priority') {
      orderClause = `
        ORDER BY 
          CASE priority 
            WHEN 'critical' THEN 1
            WHEN 'high' THEN 2
            WHEN 'medium' THEN 3
            WHEN 'low' THEN 4
          END ${sortOrder === 'desc' ? 'ASC' : 'DESC'}
      `;
    } else {
      orderClause = `ORDER BY ${sortBy} ${sortOrder.toUpperCase()}`;
    }

    const offset = (options.page - 1) * options.limit;

    const query = `
      SELECT 
        bi.*,
        COUNT(bif.feedback_id) as feedback_count,
        array_agg(DISTINCT f.type) as feedback_types,
        avg(fa.priority) as avg_feedback_priority
      FROM backlog_items bi
      LEFT JOIN backlog_item_feedback bif ON bi.id = bif.backlog_item_id
      LEFT JOIN feedback f ON bif.feedback_id = f.id
      LEFT JOIN feedback_analysis fa ON f.id = fa.feedback_id
      ${whereClause}
      GROUP BY bi.id
      ${orderClause}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    queryParams.push(options.limit, offset);

    const [itemsResult, countResult] = await Promise.all([
      this.db.query(query, queryParams),
      this.db.query(`SELECT COUNT(*) FROM backlog_items bi ${whereClause}`, queryParams.slice(0, -2))
    ]);

    const total = parseInt(countResult.rows[0].count);
    const hasMore = offset + options.limit < total;

    return {
      items: itemsResult.rows,
      total,
      hasMore
    };
  }

  /**
   * Update backlog item status and details
   */
  async updateBacklogItem(
    itemId: string, 
    updates: Partial<BacklogItem>,
    updatedBy: string
  ): Promise<BacklogItem> {
    const client = await this.db.connect();
    
    try {
      await client.query('BEGIN');

      const updateQuery = `
        UPDATE backlog_items 
        SET 
          title = COALESCE($2, title),
          description = COALESCE($3, description),
          type = COALESCE($4, type),
          priority = COALESCE($5, priority),
          status = COALESCE($6, status),
          estimate = COALESCE($7, estimate),
          business_value = COALESCE($8, business_value),
          user_impact = COALESCE($9, user_impact),
          updated_at = NOW(),
          updated_by = $10
        WHERE id = $1
        RETURNING *
      `;

      const result = await client.query(updateQuery, [
        itemId,
        updates.title,
        updates.description,
        updates.type,
        updates.priority,
        updates.status,
        updates.estimate,
        updates.businessValue,
        updates.userImpact,
        updatedBy
      ]);

      if (result.rows.length === 0) {
        throw new Error('Backlog item not found');
      }

      const updatedItem = result.rows[0];

      // Log status change
      await client.query(`
        INSERT INTO backlog_item_history (
          item_id, changed_by, change_type, old_value, new_value, created_at
        ) VALUES ($1, $2, $3, $4, $5, NOW())
      `, [
        itemId,
        updatedBy,
        'status_change',
        'previous_status', // In production, fetch current status first
        updates.status,
      ]);

      await client.query('COMMIT');

      return updatedItem;

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Get backlog analytics and metrics
   */
  async getBacklogAnalytics(): Promise<any> {
    const queries = {
      overview: `
        SELECT 
          COUNT(*) as total_items,
          COUNT(CASE WHEN status = 'proposed' THEN 1 END) as proposed_items,
          COUNT(CASE WHEN status = 'approved' THEN 1 END) as approved_items,
          COUNT(CASE WHEN status = 'in_progress' THEN 1 END) as in_progress_items,
          COUNT(CASE WHEN status = 'testing' THEN 1 END) as testing_items,
          COUNT(CASE WHEN status = 'done' THEN 1 END) as completed_items,
          AVG(estimate) as avg_estimate,
          SUM(CASE WHEN status = 'done' THEN business_value ELSE 0 END) as delivered_value
        FROM backlog_items
      `,

      byType: `
        SELECT 
          type,
          COUNT(*) as count,
          AVG(estimate) as avg_estimate,
          AVG(business_value) as avg_business_value,
          AVG(user_impact) as avg_user_impact
        FROM backlog_items
        GROUP BY type
        ORDER BY count DESC
      `,

      byPriority: `
        SELECT 
          priority,
          COUNT(*) as count,
          COUNT(CASE WHEN status = 'done' THEN 1 END) as completed_count,
          AVG(estimate) as avg_estimate
        FROM backlog_items
        GROUP BY priority
        ORDER BY 
          CASE priority 
            WHEN 'critical' THEN 1
            WHEN 'high' THEN 2
            WHEN 'medium' THEN 3
            WHEN 'low' THEN 4
          END
      `,

      topItems: `
        SELECT 
          bi.title,
          bi.type,
          bi.priority,
          bi.status,
          bi.business_value,
          bi.user_impact,
          COUNT(bif.feedback_id) as feedback_count,
          bi.created_at
        FROM backlog_items bi
        LEFT JOIN backlog_item_feedback bif ON bi.id = bif.backlog_item_id
        GROUP BY bi.id, bi.title, bi.type, bi.priority, bi.status, bi.business_value, bi.user_impact, bi.created_at
        ORDER BY 
          (bi.business_value * 0.4 + bi.user_impact * 0.3 + COUNT(bif.feedback_id) * 0.3) DESC,
          CASE bi.priority 
            WHEN 'critical' THEN 1
            WHEN 'high' THEN 2
            WHEN 'medium' THEN 3
            WHEN 'low' THEN 4
          END ASC
        LIMIT 10
      `,

      velocity: `
        SELECT 
          DATE_TRUNC('week', updated_at) as week,
          COUNT(CASE WHEN status = 'done' THEN 1 END) as completed_items,
          SUM(CASE WHEN status = 'done' THEN estimate ELSE 0 END) as completed_estimate,
          AVG(CASE WHEN status = 'done' THEN business_value END) as avg_completed_value
        FROM backlog_items
        WHERE updated_at >= NOW() - INTERVAL '12 weeks'
        GROUP BY week
        ORDER BY week
      `
    };

    const [overview, byType, byPriority, topItems, velocity] = await Promise.all([
      this.db.query(queries.overview),
      this.db.query(queries.byType),
      this.db.query(queries.byPriority),
      this.db.query(queries.topItems),
      this.db.query(queries.velocity)
    ]);

    return {
      overview: overview.rows[0],
      byType: byType.rows,
      byPriority: byPriority.rows,
      topItems: topItems.rows,
      velocity: velocity.rows,
      generatedAt: new Date().toISOString()
    };
  }

  /**
   * Prioritize backlog using weighted scoring
   */
  async prioritizeBacklog(): Promise<void> {
    const query = `
      UPDATE backlog_items 
      SET 
        priority_score = (
          business_value * 0.4 +
          user_impact * 0.3 +
          (SELECT COUNT(*) FROM backlog_item_feedback bif WHERE bif.backlog_item_id = backlog_items.id) * 0.2 +
          CASE 
            WHEN created_at >= NOW() - INTERVAL '7 days' THEN 10
            WHEN created_at >= NOW() - INTERVAL '30 days' THEN 5
            ELSE 0
          END * 0.1
        ),
        updated_at = NOW()
      WHERE status IN ('proposed', 'approved')
    `;

    const result = await this.db.query(query);
    
    logger.info('Backlog prioritization completed', { 
      updatedItems: result.rowCount 
    });
  }

  // Private helper methods

  private async findSimilarBacklogItem(feedback: Feedback, analysis: FeedbackAnalysis): Promise<BacklogItem | null> {
    // Look for similar items based on feature, category, and keywords
    const query = `
      SELECT bi.*
      FROM backlog_items bi
      JOIN backlog_item_feedback bif ON bi.id = bif.backlog_item_id
      JOIN feedback f ON bif.feedback_id = f.id
      JOIN feedback_analysis fa ON f.id = fa.feedback_id
      WHERE bi.status IN ('proposed', 'approved')
        AND f.context->>'feature' = $1
        AND fa.category = $2
        AND fa.keywords && $3
        AND bi.type = $4
      ORDER BY bi.created_at DESC
      LIMIT 1
    `;

    const backlogType = this.determineBacklogType(feedback, analysis);

    const result = await this.db.query(query, [
      feedback.context.feature,
      analysis.category,
      JSON.stringify(analysis.keywords),
      backlogType
    ]);

    return result.rows.length > 0 ? result.rows[0] : null;
  }

  private async linkFeedbackToBacklogItem(itemId: string, feedbackId: string): Promise<BacklogItem> {
    const client = await this.db.connect();
    
    try {
      await client.query('BEGIN');

      // Link feedback to backlog item
      await client.query(`
        INSERT INTO backlog_item_feedback (backlog_item_id, feedback_id, linked_at)
        VALUES ($1, $2, NOW())
        ON CONFLICT (backlog_item_id, feedback_id) DO NOTHING
      `, [itemId, feedbackId]);

      // Update backlog item's feedback IDs array
      await client.query(`
        UPDATE backlog_items 
        SET 
          feedback_ids = array_append(
            COALESCE(feedback_ids, ARRAY[]::varchar[]), 
            $2
          ),
          updated_at = NOW()
        WHERE id = $1 
          AND NOT ($2 = ANY(COALESCE(feedback_ids, ARRAY[]::varchar[])))
      `, [itemId, feedbackId]);

      // Recalculate user impact based on additional feedback
      await client.query(`
        UPDATE backlog_items 
        SET user_impact = (
          SELECT COUNT(DISTINCT f.user_id) * 10 +
                 COUNT(*) * 5
          FROM backlog_item_feedback bif
          JOIN feedback f ON bif.feedback_id = f.id
          WHERE bif.backlog_item_id = $1
        )
        WHERE id = $1
      `, [itemId]);

      // Get updated item
      const result = await client.query('SELECT * FROM backlog_items WHERE id = $1', [itemId]);
      
      await client.query('COMMIT');

      logger.info('Feedback linked to backlog item', { itemId, feedbackId });

      return result.rows[0];

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  private generateBacklogTitle(feedback: Feedback, analysis: FeedbackAnalysis): string {
    if ('title' in feedback && feedback.title) {
      return feedback.title;
    }

    if (feedback.type === 'feature') {
      return `Feature Request: ${feedback.context.feature} Enhancement`;
    }

    if (feedback.type === 'bug') {
      return `Bug Fix: ${feedback.context.feature} Issue`;
    }

    const categoryTitle: Record<string, string> = {
      'performance': 'Performance Improvement',
      'usability': 'Usability Enhancement', 
      'ui': 'UI/UX Improvement',
      'feature': 'Feature Enhancement'
    };
    const title = categoryTitle.hasOwnProperty(analysis.category)
      ? categoryTitle[analysis.category]
      : 'System Improvement';
    return `${title}: ${feedback.context.feature}`;
  }

  private generateBacklogDescription(feedback: Feedback, analysis: FeedbackAnalysis): string {
    let description = `**Generated from user feedback**\n\n`;

    if ('description' in feedback && feedback.description) {
      description += `**User Request:**\n${feedback.description}\n\n`;
    }

    if ('businessValue' in feedback && feedback.businessValue) {
      description += `**Business Value:**\n${feedback.businessValue}\n\n`;
    }

    if ('userStory' in feedback && feedback.userStory) {
      description += `**User Story:**\n${feedback.userStory}\n\n`;
    }

    if ('acceptanceCriteria' in feedback && feedback.acceptanceCriteria) {
      description += `**Acceptance Criteria:**\n`;
      (feedback as any).acceptanceCriteria.forEach((criteria: string, index: number) => {
        description += `${index + 1}. ${criteria}\n`;
      });
      description += '\n';
    }

    description += `**Analysis:**\n`;
    description += `- Category: ${analysis.category}\n`;
    description += `- Business Impact: ${analysis.businessImpact}\n`;
    description += `- User Sentiment: ${analysis.sentiment}\n`;
    description += `- Keywords: ${analysis.keywords.join(', ')}\n`;
    description += `- Page: ${feedback.page}\n`;
    description += `- Feature: ${feedback.context.feature}\n`;

    return description;
  }

  private determineBacklogType(feedback: Feedback, analysis: FeedbackAnalysis): 'bug' | 'feature' | 'enhancement' | 'technical_debt' {
    if (feedback.type === 'bug') {
      return 'bug';
    }

    if (feedback.type === 'feature') {
      return 'feature';
    }

    if (analysis.category === 'performance' || analysis.subcategory === 'technical') {
      return 'technical_debt';
    }

    return 'enhancement';
  }

  private mapAnalysisPriorityToBacklogPriority(businessImpact: string): 'low' | 'medium' | 'high' | 'critical' {
    const mapping = {
      'low': 'low' as const,
      'medium': 'medium' as const, 
      'high': 'high' as const,
      'critical': 'critical' as const
    };

    return mapping[businessImpact as keyof typeof mapping] || 'medium';
  }

  private estimateEffort(feedback: Feedback, analysis: FeedbackAnalysis): number {
    let effort = 5; // Default story points

    // Type-based estimation
    if (feedback.type === 'bug') effort = 3;
    if (feedback.type === 'feature') effort = 8;

    // Complexity based on description length and keywords
    if ('description' in feedback && feedback.description) {
      const descLength = feedback.description.length;
      if (descLength > 500) effort += 2;
      if (descLength > 1000) effort += 3;
    }

    // Category-based adjustments
    const categoryEffort: Record<string, number> = {
      'performance': 5,
      'ui': 3,
      'backend': 8,
      'integration': 13,
      'security': 8
    };
    const key = analysis.subcategory || analysis.category;
    const categoryAdjustment = Object.prototype.hasOwnProperty.call(categoryEffort, key)
      ? categoryEffort[key]
      : 5;
    effort = Math.round((effort + categoryAdjustment) / 2);

    // Keywords that indicate complexity
    const complexKeywords = ['integration', 'api', 'database', 'security', 'performance'];
  if (analysis.keywords.some((k: string) => complexKeywords.includes(k))) {
      effort += 3;
    }

    return Math.min(Math.max(effort, 1), 21); // Fibonacci scale, capped at 21
  }

  private calculateBusinessValue(feedback: Feedback, analysis: FeedbackAnalysis): number {
    let value = 50; // Base value

    // Business impact weighting
    const impactValue = { low: 20, medium: 50, high: 80, critical: 100 };
  value = impactValue[analysis.businessImpact as keyof typeof impactValue] || 50;

    // Type-based value
    if (feedback.type === 'feature') value += 20;
    if (feedback.type === 'bug' && analysis.businessImpact === 'high') value += 30;

    // Keyword-based value adjustments
    const highValueKeywords = ['revenue', 'sales', 'efficiency', 'automation', 'cost'];
  if (analysis.keywords.some((k: string) => highValueKeywords.includes(k))) {
      value += 25;
    }

    return Math.min(Math.max(value, 10), 100);
  }

  private calculateUserImpact(feedback: Feedback, analysis: FeedbackAnalysis): number {
    let impact = 50; // Base impact

    // Sentiment-based impact
    if (analysis.sentiment === 'negative') impact += 30;
    if (analysis.sentiment === 'positive') impact += 10;

    // Feature popularity (simplified - in production, use actual usage analytics)
    const popularFeatures = ['dashboard', 'procurement', 'finance', 'reports'];
    if (popularFeatures.includes(feedback.context.feature.toLowerCase())) {
      impact += 20;
    }

    // Page criticality
    const criticalPages = ['login', 'checkout', 'payment', 'dashboard'];
    if (criticalPages.some(page => feedback.page.toLowerCase().includes(page))) {
      impact += 25;
    }

    return Math.min(Math.max(impact, 10), 100);
  }

  private async storeBacklogItem(item: BacklogItem): Promise<void> {
    const query = `
      INSERT INTO backlog_items (
        id, feedback_ids, title, description, type, priority, status,
        estimate, business_value, user_impact, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
    `;

    await this.db.query(query, [
      item.id,
      JSON.stringify(item.feedbackIds),
      item.title,
      item.description,
      item.type,
      item.priority,
      item.status,
      item.estimate,
      item.businessValue,
      item.userImpact,
      item.createdAt,
      item.updatedAt
    ]);

    // Create initial link between backlog item and feedback
    for (const feedbackId of item.feedbackIds) {
      await this.db.query(`
        INSERT INTO backlog_item_feedback (backlog_item_id, feedback_id, linked_at)
        VALUES ($1, $2, NOW())
      `, [item.id, feedbackId]);
    }
  }
}

// ...existing code...
