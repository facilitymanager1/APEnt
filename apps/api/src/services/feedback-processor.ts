import { Pool } from 'pg';
import { Feedback, FeedbackAnalysis } from '@apent/shared';
import { logger } from '@apent/common';
import { SentimentAnalysisService } from './sentiment-analysis';
import { DatabaseService } from './database';

export class FeedbackProcessor {
  private db: Pool;
  private sentimentAnalysis: SentimentAnalysisService;
  private dbService: DatabaseService;

  constructor() {
    this.db = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });
    this.sentimentAnalysis = new SentimentAnalysisService();
    this.dbService = new DatabaseService();
  }

  /**
   * Store feedback in the database
   */
  async storeFeedback(feedback: Feedback): Promise<void> {
    const client = await this.db.connect();
    
    try {
      await client.query('BEGIN');

      // Insert main feedback record
      const feedbackQuery = `
        INSERT INTO feedback (
          id, user_id, session_id, type, timestamp, page, user_agent,
          context, rating, title, description, category, severity, priority,
          business_value, user_story, acceptance_criteria, steps_to_reproduce,
          expected_behavior, actual_behavior, environment, console_errors,
          attachments, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14,
          $15, $16, $17, $18, $19, $20, $21, $22, $23, NOW(), NOW()
        )
      `;

      const feedbackValues = [
        feedback.id,
        feedback.userId,
        feedback.sessionId,
        feedback.type,
        feedback.timestamp,
        feedback.page,
        feedback.userAgent,
        JSON.stringify(feedback.context),
        (feedback as any).rating || null,
        (feedback as any).title || null,
        (feedback as any).description || null,
        (feedback as any).category || null,
        (feedback as any).severity || null,
        (feedback as any).priority || null,
        (feedback as any).businessValue || null,
        (feedback as any).userStory || null,
        (feedback as any).acceptanceCriteria ? JSON.stringify((feedback as any).acceptanceCriteria) : null,
        (feedback as any).stepsToReproduce ? JSON.stringify((feedback as any).stepsToReproduce) : null,
        (feedback as any).expectedBehavior || null,
        (feedback as any).actualBehavior || null,
        (feedback as any).environment ? JSON.stringify((feedback as any).environment) : null,
        (feedback as any).consoleErrors ? JSON.stringify((feedback as any).consoleErrors) : null,
        (feedback as any).attachments ? JSON.stringify((feedback as any).attachments) : null
      ];

      await client.query(feedbackQuery, feedbackValues);

      // Insert feedback tags for better categorization
      if (feedback.context.metadata) {
        const tags = this.extractTags(feedback);
        for (const tag of tags) {
          await client.query(
            'INSERT INTO feedback_tags (feedback_id, tag, created_at) VALUES ($1, $2, NOW())',
            [feedback.id, tag]
          );
        }
      }

      await client.query('COMMIT');
      
      logger.info('Feedback stored successfully', { feedbackId: feedback.id });
      
    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Error storing feedback:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Analyze feedback using ML/AI services
   */
  async analyzeFeedback(feedback: Feedback): Promise<FeedbackAnalysis> {
    try {
      const textContent = this.extractTextContent(feedback);
      
      // Get sentiment analysis
      const sentimentResult = await this.sentimentAnalysis.analyzeSentiment(textContent);
      
      // Extract keywords using TF-IDF or similar
      const keywords = await this.extractKeywords(textContent);
      
      // Categorize feedback
      const category = await this.categorizeFeedback(feedback, keywords);
      
      // Assess business impact
      const businessImpact = this.assessBusinessImpact(feedback, sentimentResult, keywords);
      
      // Calculate priority score
      const priority = this.calculatePriority(feedback, sentimentResult, businessImpact);

      const analysis: FeedbackAnalysis = {
        sentiment: sentimentResult.sentiment,
        confidence: sentimentResult.confidence,
        keywords,
        category: category.primary,
        subcategory: category.secondary,
        priority,
        businessImpact
      };

      // Store analysis results
      await this.storeAnalysis(feedback.id, analysis);

      return analysis;

    } catch (error) {
      logger.error('Error analyzing feedback:', error, { feedbackId: feedback.id });
      throw error;
    }
  }

  /**
   * Get user's feedback history
   */
  async getUserFeedback(userId: string, options: {
    page: number;
    limit: number;
    type?: string;
    status?: string;
  }): Promise<{
    feedback: Feedback[];
    total: number;
    hasMore: boolean;
  }> {
    const offset = (options.page - 1) * options.limit;
    
    let whereClause = 'WHERE user_id = $1';
    let queryParams: any[] = [userId];
    let paramIndex = 2;

    if (options.type) {
      whereClause += ` AND type = $${paramIndex}`;
      queryParams.push(options.type);
      paramIndex++;
    }

    if (options.status) {
      whereClause += ` AND processing_status = $${paramIndex}`;
      queryParams.push(options.status);
      paramIndex++;
    }

    const query = `
      SELECT f.*, fa.sentiment, fa.category, fa.priority, fa.business_impact,
             fr.message as response_message, fr.status as response_status
      FROM feedback f
      LEFT JOIN feedback_analysis fa ON f.id = fa.feedback_id
      LEFT JOIN feedback_responses fr ON f.id = fr.feedback_id
      ${whereClause}
      ORDER BY f.created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    queryParams.push(options.limit, offset);

    const [feedbackResult, countResult] = await Promise.all([
      this.db.query(query, queryParams),
      this.db.query(`SELECT COUNT(*) FROM feedback ${whereClause}`, queryParams.slice(0, -2))
    ]);

    const total = parseInt(countResult.rows[0].count);
    const hasMore = offset + options.limit < total;

    return {
      feedback: feedbackResult.rows,
      total,
      hasMore
    };
  }

  /**
   * Get feedback analytics
   */
  async getAnalytics(options: {
    timeframe: string;
    groupBy: string;
  }): Promise<any> {
    const timeframeMap = {
      '7d': '7 days',
      '30d': '30 days',
      '90d': '90 days',
      '1y': '1 year'
    };

    const interval = timeframeMap[options.timeframe] || '30 days';
    
    const queries = {
      overview: `
        SELECT 
          COUNT(*) as total_feedback,
          COUNT(CASE WHEN type = 'quick' AND rating = 'thumbs_up' THEN 1 END) as positive_quick,
          COUNT(CASE WHEN type = 'quick' AND rating = 'thumbs_down' THEN 1 END) as negative_quick,
          COUNT(CASE WHEN type = 'bug' THEN 1 END) as bug_reports,
          COUNT(CASE WHEN type = 'feature' THEN 1 END) as feature_requests,
          AVG(CASE WHEN type = 'detailed' THEN rating END) as avg_detailed_rating
        FROM feedback 
        WHERE created_at >= NOW() - INTERVAL '${interval}'
      `,
      
      trends: `
        SELECT 
          DATE_TRUNC('${options.groupBy}', created_at) as period,
          COUNT(*) as count,
          COUNT(CASE WHEN fa.sentiment = 'positive' THEN 1 END) as positive,
          COUNT(CASE WHEN fa.sentiment = 'negative' THEN 1 END) as negative,
          COUNT(CASE WHEN fa.sentiment = 'neutral' THEN 1 END) as neutral
        FROM feedback f
        LEFT JOIN feedback_analysis fa ON f.id = fa.feedback_id
        WHERE f.created_at >= NOW() - INTERVAL '${interval}'
        GROUP BY period
        ORDER BY period
      `,
      
      categories: `
        SELECT 
          category,
          COUNT(*) as count,
          AVG(priority) as avg_priority
        FROM feedback f
        JOIN feedback_analysis fa ON f.id = fa.feedback_id
        WHERE f.created_at >= NOW() - INTERVAL '${interval}'
        GROUP BY category
        ORDER BY count DESC
      `,
      
      pages: `
        SELECT 
          page,
          context->>'feature' as feature,
          COUNT(*) as feedback_count,
          AVG(CASE WHEN type = 'detailed' THEN rating END) as avg_rating
        FROM feedback 
        WHERE created_at >= NOW() - INTERVAL '${interval}'
        GROUP BY page, context->>'feature'
        ORDER BY feedback_count DESC
        LIMIT 20
      `
    };

    const [overview, trends, categories, pages] = await Promise.all([
      this.db.query(queries.overview),
      this.db.query(queries.trends),
      this.db.query(queries.categories),
      this.db.query(queries.pages)
    ]);

    return {
      overview: overview.rows[0],
      trends: trends.rows,
      categories: categories.rows,
      pages: pages.rows,
      timeframe: options.timeframe,
      generatedAt: new Date().toISOString()
    };
  }

  /**
   * Respond to feedback
   */
  async respondToFeedback(feedbackId: string, response: {
    message: string;
    status: string;
    responderId: string;
    timestamp: Date;
  }): Promise<any> {
    const query = `
      INSERT INTO feedback_responses (
        feedback_id, responder_id, message, status, created_at
      ) VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;

    const result = await this.db.query(query, [
      feedbackId,
      response.responderId,
      response.message,
      response.status,
      response.timestamp
    ]);

    // Update feedback status
    await this.db.query(
      'UPDATE feedback SET processing_status = $1, updated_at = NOW() WHERE id = $2',
      [response.status, feedbackId]
    );

    return result.rows[0];
  }

  /**
   * Get feedback trends and insights
   */
  async getTrends(): Promise<any> {
    const queries = {
      topIssues: `
        SELECT 
          f.context->>'feature' as feature,
          fa.category,
          COUNT(*) as frequency,
          AVG(fa.priority) as avg_priority,
          string_agg(DISTINCT fa.keywords::text, ', ') as common_keywords
        FROM feedback f
        JOIN feedback_analysis fa ON f.id = fa.feedback_id
        WHERE f.created_at >= NOW() - INTERVAL '30 days'
          AND fa.sentiment = 'negative'
        GROUP BY f.context->>'feature', fa.category
        HAVING COUNT(*) >= 3
        ORDER BY frequency DESC, avg_priority DESC
        LIMIT 10
      `,
      
      satisfactionTrend: `
        SELECT 
          DATE_TRUNC('week', f.created_at) as week,
          AVG(CASE WHEN f.type = 'detailed' THEN f.rating END) as avg_rating,
          COUNT(CASE WHEN f.type = 'quick' AND f.rating = 'thumbs_up' THEN 1 END)::float / 
          NULLIF(COUNT(CASE WHEN f.type = 'quick' THEN 1 END), 0) * 100 as quick_satisfaction
        FROM feedback f
        WHERE f.created_at >= NOW() - INTERVAL '12 weeks'
        GROUP BY week
        ORDER BY week
      `,
      
      emergingKeywords: `
        WITH keyword_freq AS (
          SELECT 
            unnest(fa.keywords) as keyword,
            DATE_TRUNC('week', f.created_at) as week,
            COUNT(*) as frequency
          FROM feedback f
          JOIN feedback_analysis fa ON f.id = fa.feedback_id
          WHERE f.created_at >= NOW() - INTERVAL '4 weeks'
          GROUP BY keyword, week
        ),
        keyword_growth AS (
          SELECT 
            keyword,
            LAG(frequency) OVER (PARTITION BY keyword ORDER BY week) as prev_freq,
            frequency as curr_freq,
            week
          FROM keyword_freq
        )
        SELECT 
          keyword,
          curr_freq,
          COALESCE(((curr_freq - prev_freq)::float / NULLIF(prev_freq, 0) * 100), 0) as growth_rate
        FROM keyword_growth
        WHERE week = DATE_TRUNC('week', NOW() - INTERVAL '1 week')
          AND curr_freq >= 3
        ORDER BY growth_rate DESC
        LIMIT 10
      `
    };

    const [topIssues, satisfactionTrend, emergingKeywords] = await Promise.all([
      this.db.query(queries.topIssues),
      this.db.query(queries.satisfactionTrend),
      this.db.query(queries.emergingKeywords)
    ]);

    return {
      topIssues: topIssues.rows,
      satisfactionTrend: satisfactionTrend.rows,
      emergingKeywords: emergingKeywords.rows,
      generatedAt: new Date().toISOString()
    };
  }

  /**
   * Update processing status
   */
  async updateProcessingStatus(
    feedbackId: string, 
    status: string, 
    analysis: FeedbackAnalysis | null,
    error?: string
  ): Promise<void> {
    const query = `
      UPDATE feedback 
      SET processing_status = $1, processing_error = $2, updated_at = NOW()
      WHERE id = $3
    `;

    await this.db.query(query, [status, error || null, feedbackId]);

    if (analysis && status === 'processed') {
      await this.storeAnalysis(feedbackId, analysis);
    }
  }

  // Private helper methods
  private extractTags(feedback: Feedback): string[] {
    const tags: string[] = [];
    
    // Add page-based tags
    tags.push(`page:${feedback.page}`);
    tags.push(`feature:${feedback.context.feature}`);
    
    // Add type-based tags
    tags.push(`type:${feedback.type}`);
    
    // Add device/browser tags if available
    if (feedback.userAgent) {
      if (feedback.userAgent.includes('Mobile')) tags.push('device:mobile');
      if (feedback.userAgent.includes('Chrome')) tags.push('browser:chrome');
      if (feedback.userAgent.includes('Firefox')) tags.push('browser:firefox');
      if (feedback.userAgent.includes('Safari')) tags.push('browser:safari');
    }
    
    return tags;
  }

  private extractTextContent(feedback: Feedback): string {
    let content = '';
    
    if ('title' in feedback && feedback.title) {
      content += feedback.title + ' ';
    }
    
    if ('description' in feedback && feedback.description) {
      content += feedback.description + ' ';
    }
    
    if ('businessValue' in feedback && feedback.businessValue) {
      content += feedback.businessValue + ' ';
    }
    
    if ('userStory' in feedback && feedback.userStory) {
      content += feedback.userStory + ' ';
    }
    
    return content.trim();
  }

  private async extractKeywords(text: string): Promise<string[]> {
    // Simple keyword extraction - in production, use more sophisticated NLP
    const stopWords = new Set(['the', 'is', 'at', 'which', 'on', 'and', 'or', 'but', 'in', 'with']);
    
    const words = text
      .toLowerCase()
      .replace(/[^\w\s]/g, '')
      .split(/\s+/)
      .filter(word => word.length > 2 && !stopWords.has(word));
    
    // Count frequency and return top keywords
    const frequency = words.reduce((acc, word) => {
      acc[word] = (acc[word] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    return Object.entries(frequency)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .map(([word]) => word);
  }

  private async categorizeFeedback(feedback: Feedback, keywords: string[]): Promise<{
    primary: string;
    secondary?: string;
  }> {
    // Rule-based categorization - can be enhanced with ML models
    if (feedback.type === 'bug') {
      return { primary: 'bug', secondary: this.getSecondaryBugCategory(keywords) };
    }
    
    if (feedback.type === 'feature') {
      return { primary: 'feature', secondary: this.getSecondaryFeatureCategory(keywords) };
    }
    
    // Analyze keywords for detailed feedback
    const performanceKeywords = ['slow', 'fast', 'loading', 'speed', 'performance'];
    const usabilityKeywords = ['confusing', 'difficult', 'easy', 'intuitive', 'user-friendly'];
    
    if (keywords.some(k => performanceKeywords.includes(k))) {
      return { primary: 'performance' };
    }
    
    if (keywords.some(k => usabilityKeywords.includes(k))) {
      return { primary: 'usability' };
    }
    
    return { primary: 'general' };
  }

  private getSecondaryBugCategory(keywords: string[]): string {
    if (keywords.some(k => ['ui', 'display', 'layout'].includes(k))) return 'ui';
    if (keywords.some(k => ['api', 'server', 'backend'].includes(k))) return 'backend';
    if (keywords.some(k => ['data', 'database', 'sync'].includes(k))) return 'data';
    return 'general';
  }

  private getSecondaryFeatureCategory(keywords: string[]): string {
    if (keywords.some(k => ['report', 'dashboard', 'analytics'].includes(k))) return 'reporting';
    if (keywords.some(k => ['search', 'filter', 'sort'].includes(k))) return 'search';
    if (keywords.some(k => ['notification', 'email', 'alert'].includes(k))) return 'notifications';
    return 'enhancement';
  }

  private assessBusinessImpact(
    feedback: Feedback, 
    sentiment: any, 
    keywords: string[]
  ): 'low' | 'medium' | 'high' | 'critical' {
    let score = 0;
    
    // Type-based scoring
    if (feedback.type === 'bug') score += 2;
    if (feedback.type === 'feature') score += 1;
    
    // Sentiment-based scoring
    if (sentiment.sentiment === 'negative') score += 2;
    if (sentiment.confidence > 0.8) score += 1;
    
    // Keyword-based scoring
    const criticalKeywords = ['crash', 'data loss', 'security', 'payment', 'money'];
    const highKeywords = ['error', 'broken', 'failed', 'cannot', 'unable'];
    
    if (keywords.some(k => criticalKeywords.includes(k))) score += 3;
    if (keywords.some(k => highKeywords.includes(k))) score += 2;
    
    // Severity/priority from feedback
    if ('severity' in feedback) {
      const severityScore = { low: 0, medium: 1, high: 2, critical: 3 };
      score += severityScore[feedback.severity] || 0;
    }
    
    if (score >= 6) return 'critical';
    if (score >= 4) return 'high';
    if (score >= 2) return 'medium';
    return 'low';
  }

  private calculatePriority(
    feedback: Feedback, 
    sentiment: any, 
    businessImpact: string
  ): number {
    let priority = 0;
    
    // Business impact weighting
    const impactWeight = { low: 1, medium: 2, high: 3, critical: 4 };
    priority += (impactWeight[businessImpact] || 1) * 25;
    
    // Sentiment weighting
    if (sentiment.sentiment === 'negative') priority += 20;
    if (sentiment.confidence > 0.8) priority += 10;
    
    // Type weighting
    const typeWeight = { bug: 30, feature: 20, detailed: 15, quick: 10 };
    priority += typeWeight[feedback.type] || 10;
    
    // User engagement (simplified)
    if (feedback.context.metadata?.engagement === 'high') priority += 15;
    
    return Math.min(priority, 100); // Cap at 100
  }

  private async storeAnalysis(feedbackId: string, analysis: FeedbackAnalysis): Promise<void> {
    const query = `
      INSERT INTO feedback_analysis (
        feedback_id, sentiment, confidence, keywords, category, subcategory,
        priority, business_impact, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
      ON CONFLICT (feedback_id) 
      DO UPDATE SET 
        sentiment = $2, confidence = $3, keywords = $4, category = $5,
        subcategory = $6, priority = $7, business_impact = $8, updated_at = NOW()
    `;

    await this.db.query(query, [
      feedbackId,
      analysis.sentiment,
      analysis.confidence,
      JSON.stringify(analysis.keywords),
      analysis.category,
      analysis.subcategory,
      analysis.priority,
      analysis.businessImpact
    ]);
  }
}

export { FeedbackProcessor };
