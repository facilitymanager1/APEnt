import express from 'express';
import { body, validationResult } from 'express-validator';
import rateLimit from 'express-rate-limit';
import { authenticateToken } from '../middleware/auth';
import { logger } from '@apent/common';
import { Feedback, FeedbackAnalysis } from '@apent/shared';
import { FeedbackProcessor } from '../services/feedback-processor';
import { RCAService } from '../services/rca-service';
import { BacklogService } from '../services/backlog-service';
import { NotificationService } from '../services/notification-service';

const router = express.Router();

// Rate limiting for feedback submissions
const feedbackRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // limit each IP to 10 requests per windowMs
  message: {
    error: 'Too many feedback submissions, please try again later',
    code: 'RATE_LIMIT_EXCEEDED'
  }
});

// Initialize services
const feedbackProcessor = new FeedbackProcessor();
const rcaService = new RCAService();
const backlogService = new BacklogService();
const notificationService = new NotificationService();

// Feedback submission validation
const feedbackValidation = [
  body('type').isIn(['quick', 'detailed', 'bug', 'feature']),
  body('page').isString().notEmpty(),
  body('context.feature').isString().notEmpty(),
  body('userId').isString().notEmpty(),
  body('sessionId').isString().notEmpty(),
];

/**
 * @route POST /api/feedback
 * @desc Submit user feedback
 * @access Private
 */
router.post('/', 
  feedbackRateLimit,
  authenticateToken,
  feedbackValidation,
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: errors.array()
        });
      }

      const feedback: Feedback = {
        ...req.body,
        id: `feedback_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        timestamp: new Date(),
        userAgent: req.get('User-Agent') || 'unknown'
      };

      // Store feedback in database
      await feedbackProcessor.storeFeedback(feedback);

      // Process feedback asynchronously
      processFeedbackAsync(feedback);

      logger.info('Feedback submitted successfully', {
        feedbackId: feedback.id,
        userId: feedback.userId,
        type: feedback.type,
        page: feedback.page,
        feature: feedback.context.feature
      });

      res.status(201).json({
        success: true,
        data: {
          id: feedback.id,
          message: 'Feedback submitted successfully'
        }
      });

    } catch (error) {
      logger.error('Error submitting feedback:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to submit feedback'
      });
    }
  }
);

/**
 * @route GET /api/feedback
 * @desc Get user's feedback history
 * @access Private
 */
router.get('/', authenticateToken, async (req, res) => {
  try {
    const userId = req.user?.id;
    const { page = 1, limit = 20, type, status } = req.query;

    const feedback = await feedbackProcessor.getUserFeedback(userId, {
      page: Number(page),
      limit: Number(limit),
      type: type as string,
      status: status as string
    });

    res.json({
      success: true,
      data: feedback
    });

  } catch (error) {
    logger.error('Error fetching user feedback:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch feedback'
    });
  }
});

/**
 * @route GET /api/feedback/analytics
 * @desc Get feedback analytics (admin only)
 * @access Private (Admin)
 */
router.get('/analytics', authenticateToken, async (req, res) => {
  try {
    // Check admin permissions
    if (!req.user?.permissions.includes('feedback:analytics')) {
      return res.status(403).json({
        success: false,
        error: 'Insufficient permissions'
      });
    }

    const { timeframe = '30d', groupBy = 'day' } = req.query;
    
    const analytics = await feedbackProcessor.getAnalytics({
      timeframe: timeframe as string,
      groupBy: groupBy as string
    });

    res.json({
      success: true,
      data: analytics
    });

  } catch (error) {
    logger.error('Error fetching feedback analytics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch analytics'
    });
  }
});

/**
 * @route POST /api/feedback/:id/response
 * @desc Respond to feedback (admin only)
 * @access Private (Admin)
 */
router.post('/:id/response', 
  authenticateToken,
  [
    body('message').isString().notEmpty(),
    body('status').optional().isIn(['acknowledged', 'in_progress', 'resolved', 'closed'])
  ],
  async (req, res) => {
    try {
      // Check admin permissions
      if (!req.user?.permissions.includes('feedback:respond')) {
        return res.status(403).json({
          success: false,
          error: 'Insufficient permissions'
        });
      }

      const { id } = req.params;
      const { message, status = 'acknowledged' } = req.body;

      const response = await feedbackProcessor.respondToFeedback(id, {
        message,
        status,
        responderId: req.user.id,
        timestamp: new Date()
      });

      // Send notification to feedback author
      await notificationService.notifyFeedbackResponse(id, response);

      res.json({
        success: true,
        data: response
      });

    } catch (error) {
      logger.error('Error responding to feedback:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to respond to feedback'
      });
    }
  }
);

/**
 * @route GET /api/feedback/trends
 * @desc Get feedback trends and insights
 * @access Private (Admin)
 */
router.get('/trends', authenticateToken, async (req, res) => {
  try {
    if (!req.user?.permissions.includes('feedback:analytics')) {
      return res.status(403).json({
        success: false,
        error: 'Insufficient permissions'
      });
    }

    const trends = await feedbackProcessor.getTrends();

    res.json({
      success: true,
      data: trends
    });

  } catch (error) {
    logger.error('Error fetching feedback trends:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch trends'
    });
  }
});

// Async feedback processing pipeline
async function processFeedbackAsync(feedback: Feedback) {
  try {
    logger.info('Processing feedback asynchronously', { feedbackId: feedback.id });

    // Step 1: Analyze sentiment and categorize
    const analysis = await feedbackProcessor.analyzeFeedback(feedback);
    
    // Step 2: Check for critical issues that need immediate attention
    if (shouldCreateRCATicket(feedback, analysis)) {
      const rcaTicket = await rcaService.createRCATicket(feedback, analysis);
      logger.info('RCA ticket created', { 
        feedbackId: feedback.id, 
        rcaTicketId: rcaTicket.id 
      });

      // Notify relevant teams for critical issues
      if (analysis.businessImpact === 'critical') {
        await notificationService.notifyUrgentFeedback(feedback, rcaTicket);
      }
    }

    // Step 3: Add to product backlog if it's a feature request or improvement
    if (shouldAddToBacklog(feedback, analysis)) {
      const backlogItem = await backlogService.createOrUpdateBacklogItem(feedback, analysis);
      logger.info('Backlog item created/updated', { 
        feedbackId: feedback.id, 
        backlogItemId: backlogItem.id 
      });
    }

    // Step 4: Update feedback processing status
    await feedbackProcessor.updateProcessingStatus(feedback.id, 'processed', analysis);

    // Step 5: Send acknowledgment to user (if not already sent)
    await notificationService.sendFeedbackAcknowledgment(feedback);

    logger.info('Feedback processing completed successfully', { 
      feedbackId: feedback.id 
    });

  } catch (error) {
    logger.error('Error in async feedback processing:', error, { 
      feedbackId: feedback.id 
    });
    
    // Mark as failed for retry
    await feedbackProcessor.updateProcessingStatus(feedback.id, 'failed', null, error.message);
  }
}

// Helper functions for processing decisions
function shouldCreateRCATicket(feedback: Feedback, analysis: FeedbackAnalysis): boolean {
  return (
    feedback.type === 'bug' ||
    (feedback.type === 'detailed' && analysis.sentiment === 'negative') ||
    analysis.businessImpact === 'high' ||
    analysis.businessImpact === 'critical' ||
    analysis.keywords.some(keyword => 
      ['crash', 'error', 'broken', 'failed', 'timeout', 'security'].includes(keyword.toLowerCase())
    )
  );
}

function shouldAddToBacklog(feedback: Feedback, analysis: FeedbackAnalysis): boolean {
  return (
    feedback.type === 'feature' ||
    (feedback.type === 'detailed' && analysis.sentiment === 'positive') ||
    analysis.category === 'enhancement' ||
    analysis.keywords.some(keyword => 
      ['improve', 'enhance', 'add', 'feature', 'better', 'suggestion'].includes(keyword.toLowerCase())
    )
  );
}

export default router;
