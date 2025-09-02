import express from 'express';
import { LeadService } from './services/leadService';
import { CustomerProfileService } from './services/customerProfileService';
import { EngagementLogService } from './services/engagementLogService';
import { HealthScoringService } from './services/healthScoringService';
import { CustomerSegmentationService } from './services/customerSegmentationService';
import { CampaignBuilderService } from './services/campaignBuilderService';
import { CampaignStatus } from './services/campaignBuilderService';
import { LeadScoringService } from './services/leadScoringService';
import { ReferralRewardService } from './services/referralRewardService';
import { DynamicPricingService } from './services/dynamicPricingService';

// Middleware
import { errorHandler } from './middleware/errorHandler';
import { requestLogger } from './middleware/requestLogger';
import { notFoundHandler } from './middleware/notFoundHandler';

// Simple logger
const createServiceLogger = (service: string) => ({
  info: (message: string, meta?: any) => console.log(`[${service}] INFO:`, message, meta || ''),
  error: (message: string, meta?: any) => console.error(`[${service}] ERROR:`, message, meta || ''),
  warn: (message: string, meta?: any) => console.warn(`[${service}] WARN:`, message, meta || '')
});

const logger = createServiceLogger('crm-main');

const app = express();
const PORT = process.env.PORT || 3003;

// Middleware setup
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(requestLogger);

// Initialize services
const leadService = LeadService.getInstance();
const customerService = CustomerProfileService.getInstance();
const engagementService = EngagementLogService.getInstance();
const healthScoringService = HealthScoringService.getInstance();
const segmentationService = CustomerSegmentationService.getInstance();
const campaignService = CampaignBuilderService.getInstance();
const leadScoringService = LeadScoringService.getInstance();
const referralRewardService = ReferralRewardService.getInstance();
const dynamicPricingService = DynamicPricingService.getInstance();

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'CRM Service',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// API Info endpoint
app.get('/api/info', (req, res) => {
  res.json({
    service: 'APEnt CRM Service',
    version: '1.0.0',
    description: 'Comprehensive CRM system with lead capture, customer management, engagement tracking, health scoring, lead scoring pipeline, and campaign automation',
    features: [
      'Lead capture with geolocation and file uploads',
      'Customer profile management',
      'Engagement logging and analytics',
      'Customer health scoring and churn prediction',
      'AI-powered lead scoring pipeline',
      'Top potential leads identification',
      'Customer segmentation engine',
      'Multi-channel campaign builder with A/B testing',
      'Drip campaign automation (WhatsApp, SMS, Email)',
      'Campaign analytics and interaction tracking',
      'Bulk operations and tagging',
      'Lifecycle stage transitions',
      'Advanced analytics and reporting'
    ],
    endpoints: {
      leads: '/api/leads',
      customers: '/api/customers', 
      engagements: '/api/engagements',
      health: '/api/health-scoring',
      leadScoring: '/api/lead-scoring',
      segmentation: '/api/segmentation',
      campaigns: '/api/campaigns',
      analytics: '/api/analytics'
    }
  });
});

// Root API endpoint
app.get('/api', (req, res) => {
  res.json({
    message: 'APEnt CRM Service API',
    version: '1.0.0',
    documentation: '/api/info',
    health: '/health'
  });
});

// Basic route placeholders (will be implemented in separate route files)
app.get('/api/leads', (req, res) => {
  res.json({
    message: 'Lead management endpoints',
    endpoints: [
      'GET /api/leads - Search leads',
      'POST /api/leads - Create lead',
      'GET /api/leads/:id - Get lead by ID',
      'PUT /api/leads/:id - Update lead',
      'POST /api/leads/:id/convert - Convert lead to customer',
      'POST /api/leads/:id/attachments - Add attachment',
      'POST /api/leads/bulk - Bulk operations'
    ]
  });
});

app.get('/api/customers', (req, res) => {
  res.json({
    message: 'Customer management endpoints',
    endpoints: [
      'GET /api/customers - Search customers',
      'POST /api/customers - Create customer',
      'GET /api/customers/:id - Get customer by ID',
      'PUT /api/customers/:id - Update customer',
      'GET /api/customers/:id/lifecycle - Get lifecycle transitions',
      'POST /api/customers/:id/lifecycle - Record lifecycle transition',
      'GET /api/customers/churn-risk/:level - Get customers by churn risk',
      'POST /api/customers/bulk - Bulk operations'
    ]
  });
});

app.get('/api/engagements', (req, res) => {
  res.json({
    message: 'Engagement tracking endpoints',
    endpoints: [
      'GET /api/engagements - Search engagements',
      'POST /api/engagements - Create engagement',
      'GET /api/engagements/:id - Get engagement by ID',
      'PUT /api/engagements/:id - Update engagement',
      'GET /api/engagements/customer/:customerId - Get customer engagements',
      'GET /api/engagements/lead/:leadId - Get lead engagements',
      'GET /api/engagements/follow-up - Get follow-up required',
      'GET /api/engagements/analytics - Get engagement analytics',
      'POST /api/engagements/bulk - Bulk operations'
    ]
  });
});

app.get('/api/health-scoring', (req, res) => {
  res.json({
    message: 'Health scoring and churn prediction endpoints',
    endpoints: [
      'POST /api/health-scoring/calculate - Calculate health score',
      'POST /api/health-scoring/bulk - Bulk calculate health scores',
      'GET /api/health-scoring/:customerId - Get customer health metrics',
      'GET /api/health-scoring/:customerId/history - Get health score history',
      'GET /api/health-scoring/churn-risk/:level - Get customers by churn risk',
      'GET /api/health-scoring/analytics - Get health score analytics',
      'PUT /api/health-scoring/criteria - Update scoring criteria'
    ]
  });
});

app.get('/api/segmentation', (req, res) => {
  res.json({
    message: 'Customer segmentation endpoints',
    endpoints: [
      'GET /api/segmentation/segments - Get all customer segments',
      'POST /api/segmentation/segments - Create new customer segment',
      'GET /api/segmentation/segments/:id - Get segment details',
      'PUT /api/segmentation/segments/:id - Update segment criteria',
      'DELETE /api/segmentation/segments/:id - Delete segment',
      'GET /api/segmentation/segments/:id/customers - Get customers in segment',
      'GET /api/segmentation/segments/:id/analytics - Get segment analytics',
      'GET /api/segmentation/customers/:id/segments - Get customer segments',
      'POST /api/segmentation/recalculate - Recalculate all segments'
    ]
  });
});

// ============================================================================
// CUSTOMER SEGMENTATION ROUTES
// ============================================================================

// Get all customer segments
app.get('/api/segmentation/segments', async (req, res) => {
  try {
    const segments = await segmentationService.getAllSegments();
    res.json({
      success: true,
      segments,
      total: segments.length
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get segments', { error: errorMessage });
    res.status(500).json({
      success: false,
      error: 'Failed to get segments',
      message: errorMessage
    });
  }
});

// Create new customer segment
app.post('/api/segmentation/segments', async (req, res) => {
  try {
    const { criteria } = req.body;
    
    if (!criteria || !criteria.name) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: criteria.name'
      });
    }

    const segment = await segmentationService.createSegment(criteria);
    
    res.status(201).json({
      success: true,
      segment,
      message: 'Customer segment created successfully'
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to create segment', { error: errorMessage });
    res.status(500).json({
      success: false,
      error: 'Failed to create segment',
      message: errorMessage
    });
  }
});

// Get segment details
app.get('/api/segmentation/segments/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const segment = await segmentationService.getSegmentById(id);
    
    if (!segment) {
      return res.status(404).json({
        success: false,
        error: 'Segment not found'
      });
    }

    res.json({
      success: true,
      segment
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get segment', { error: errorMessage });
    res.status(500).json({
      success: false,
      error: 'Failed to get segment',
      message: errorMessage
    });
  }
});

// Update segment criteria
app.put('/api/segmentation/segments/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { criteria } = req.body;
    
    if (!criteria) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: criteria'
      });
    }

    const segment = await segmentationService.updateSegment(id, criteria);
    
    res.json({
      success: true,
      segment,
      message: 'Segment updated successfully'
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to update segment', { error: errorMessage });
    res.status(500).json({
      success: false,
      error: 'Failed to update segment',
      message: errorMessage
    });
  }
});

// Delete segment
app.delete('/api/segmentation/segments/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await segmentationService.deleteSegment(id);
    
    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Segment not found'
      });
    }

    res.json({
      success: true,
      message: 'Segment deleted successfully'
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to delete segment', { error: errorMessage });
    res.status(500).json({
      success: false,
      error: 'Failed to delete segment',
      message: errorMessage
    });
  }
});

// Get customers in segment
app.get('/api/segmentation/segments/:id/customers', async (req, res) => {
  try {
    const { id } = req.params;
    const { limit = 50, offset = 0 } = req.query;
    
    const segmentCustomers = await segmentationService.getSegmentCustomers(id);
    
    // Apply pagination
    const paginatedResults = segmentCustomers.slice(
      parseInt(offset as string), 
      parseInt(offset as string) + parseInt(limit as string)
    );

    res.json({
      success: true,
      customers: paginatedResults,
      total: segmentCustomers.length,
      pagination: {
        limit: parseInt(limit as string),
        offset: parseInt(offset as string),
        hasMore: (parseInt(offset as string) + parseInt(limit as string)) < segmentCustomers.length
      }
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get segment customers', { error: errorMessage });
    res.status(500).json({
      success: false,
      error: 'Failed to get segment customers',
      message: errorMessage
    });
  }
});

// Get segment analytics
app.get('/api/segmentation/segments/:id/analytics', async (req, res) => {
  try {
    const { id } = req.params;
    const analytics = await segmentationService.getSegmentAnalytics(id);
    
    res.json({
      success: true,
      analytics
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get segment analytics', { error: errorMessage });
    res.status(500).json({
      success: false,
      error: 'Failed to get segment analytics',
      message: errorMessage
    });
  }
});

// Get segments for a customer
app.get('/api/segmentation/customers/:id/segments', async (req, res) => {
  try {
    const { id } = req.params;
    const customerSegments = await segmentationService.getCustomerSegments(id);
    
    res.json({
      success: true,
      segments: customerSegments,
      total: customerSegments.length
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get customer segments', { error: errorMessage });
    res.status(500).json({
      success: false,
      error: 'Failed to get customer segments',
      message: errorMessage
    });
  }
});

// Recalculate all segments
app.post('/api/segmentation/recalculate', async (req, res) => {
  try {
    await segmentationService.recalculateAllSegments();
    
    res.json({
      success: true,
      message: 'All segments recalculated successfully'
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to recalculate segments', { error: errorMessage });
    res.status(500).json({
      success: false,
      error: 'Failed to recalculate segments',
      message: errorMessage
    });
  }
});

app.get('/api/analytics', (req, res) => {
  res.json({
    message: 'Analytics and reporting endpoints',
    endpoints: [
      'GET /api/analytics/overview - CRM overview dashboard',
      'GET /api/analytics/leads - Lead analytics',
      'GET /api/analytics/customers - Customer analytics',
      'GET /api/analytics/engagements - Engagement analytics',
      'GET /api/analytics/health-scores - Health score analytics',
      'GET /api/analytics/churn-predictions - Churn prediction analytics',
      'GET /api/campaigns/:id/analytics - Campaign performance analytics'
    ]
  });
});

// =============================================
// LEAD SCORING ROUTES
// =============================================

// Lead Scoring Overview
app.get('/api/lead-scoring', (req, res) => {
  res.json({
    message: 'Lead Scoring Pipeline - AI-powered lead qualification and prioritization',
    description: 'Comprehensive scoring based on frequency, order value, payment timeliness, engagement, demographics, and behavior',
    features: [
      'Multi-factor scoring algorithm',
      'Real-time score calculation',
      'Top potential leads identification', 
      'Conversion probability estimation',
      'Actionable insights and recommendations',
      'Configurable scoring weights'
    ],
    endpoints: [
      'GET /api/lead-scoring - Service overview',
      'POST /api/lead-scoring/calculate - Calculate lead score',
      'GET /api/lead-scoring/top-potential - Get top potential leads',
      'GET /api/lead-scoring/analytics - Scoring analytics and insights',
      'GET /api/lead-scoring/scores/:leadId - Get specific lead score',
      'POST /api/lead-scoring/recalculate - Recalculate all scores',
      'PUT /api/lead-scoring/weights - Update scoring weights'
    ]
  });
});

// Calculate Lead Score
app.post('/api/lead-scoring/calculate', async (req, res) => {
  try {
    const { leadId, features } = req.body;
    
    if (!leadId || !features) {
      return res.status(400).json({
        error: 'Missing required parameters',
        message: 'Both leadId and features are required'
      });
    }
    
    const leadScore = await leadScoringService.calculateLeadScore(leadId, features);
    
    logger.info('Lead score calculated via API', { 
      leadId, 
      score: leadScore.compositeScore,
      confidence: leadScore.confidence 
    });
    
    res.json(leadScore);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to calculate lead score via API', { error: errorMessage, body: req.body });
    res.status(500).json({
      error: 'Failed to calculate lead score',
      message: errorMessage
    });
  }
});

// Get Top Potential Leads
app.get('/api/lead-scoring/top-potential', async (req, res) => {
  try {
    const { limit = 20, minScore = 70 } = req.query;
    
    const topLeads = await leadScoringService.getTopPotentialLeads(
      Number(limit),
      Number(minScore)
    );
    
    logger.info('Retrieved top potential leads via API', { 
      count: topLeads.length,
      averageScore: topLeads.length > 0 
        ? Math.round(topLeads.reduce((sum, lead) => sum + lead.compositeScore, 0) / topLeads.length)
        : 0
    });
    
    res.json({
      topLeads,
      metadata: {
        totalCount: topLeads.length,
        averageScore: topLeads.length > 0 
          ? Math.round(topLeads.reduce((sum, lead) => sum + lead.compositeScore, 0) / topLeads.length)
          : 0,
        scoreRange: {
          highest: topLeads[0]?.compositeScore || 0,
          lowest: topLeads[topLeads.length - 1]?.compositeScore || 0
        },
        filters: {
          limit: Number(limit),
          minScore: Number(minScore)
        }
      }
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get top potential leads via API', { error: errorMessage });
    res.status(500).json({
      error: 'Failed to get top potential leads',
      message: errorMessage
    });
  }
});

// Get Lead Scoring Analytics
app.get('/api/lead-scoring/analytics', async (req, res) => {
  try {
    const analytics = await leadScoringService.getLeadScoringAnalytics();
    
    logger.info('Retrieved lead scoring analytics via API', {
      totalLeads: analytics.totalLeadsScored,
      averageScore: analytics.averageScore
    });
    
    res.json(analytics);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get lead scoring analytics via API', { error: errorMessage });
    res.status(500).json({
      error: 'Failed to get lead scoring analytics',
      message: errorMessage
    });
  }
});

// Get Specific Lead Score
app.get('/api/lead-scoring/scores/:leadId', async (req, res) => {
  try {
    const { leadId } = req.params;
    const leadScore = await leadScoringService.getLeadScore(leadId);
    
    if (!leadScore) {
      return res.status(404).json({
        error: 'Lead score not found',
        message: `No score found for lead ID: ${leadId}`
      });
    }
    
    res.json(leadScore);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get lead score via API', { error: errorMessage, leadId: req.params.leadId });
    res.status(500).json({
      error: 'Failed to get lead score',
      message: errorMessage
    });
  }
});

// Recalculate All Scores
app.post('/api/lead-scoring/recalculate', async (req, res) => {
  try {
    const result = await leadScoringService.recalculateAllScores();
    
    logger.info('Recalculated all lead scores via API', result);
    
    res.json({
      success: true,
      message: 'Successfully recalculated all lead scores',
      result
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to recalculate all scores via API', { error: errorMessage });
    res.status(500).json({
      error: 'Failed to recalculate all scores',
      message: errorMessage
    });
  }
});

// Update Scoring Weights
app.put('/api/lead-scoring/weights', async (req, res) => {
  try {
    const newWeights = req.body;
    
    const updatedWeights = await leadScoringService.updateScoringWeights(newWeights);
    
    logger.info('Updated scoring weights via API', { newWeights: updatedWeights });
    
    res.json({
      success: true,
      message: 'Successfully updated scoring weights',
      weights: updatedWeights
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to update scoring weights via API', { error: errorMessage, body: req.body });
    res.status(500).json({
      error: 'Failed to update scoring weights',
      message: errorMessage
    });
  }
});

// =============================================
// END LEAD SCORING ROUTES
// =============================================

// =============================================
// CAMPAIGN BUILDER ROUTES
// =============================================

// Campaign Builder Overview
app.get('/api/campaigns', async (req, res) => {
  try {
    const campaigns = await campaignService.getAllCampaigns();
    res.json({
      campaigns,
      endpoints: [
        'GET /api/campaigns - List all campaigns',
        'POST /api/campaigns - Create new campaign',
        'GET /api/campaigns/:id - Get campaign details',
        'PUT /api/campaigns/:id - Update campaign',
        'DELETE /api/campaigns/:id - Delete campaign',
        'POST /api/campaigns/:id/launch - Launch campaign',
        'POST /api/campaigns/:id/pause - Pause campaign',
        'GET /api/campaigns/:id/analytics - Campaign analytics',
        'GET /api/campaigns/:id/interactions - Campaign interactions'
      ]
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get campaigns', { error: errorMessage });
    res.status(500).json({
      error: 'Failed to get campaigns',
      message: errorMessage
    });
  }
});

// Create Campaign
app.post('/api/campaigns', async (req, res) => {
  try {
    const { name, description, audience, schedule, dripSteps, abTestConfig, trackingConfig, budget, tags, approvalRequired } = req.body;
    
    const campaign = await campaignService.createCampaign({
      name,
      description,
      status: CampaignStatus.DRAFT,
      audience,
      schedule,
      dripSteps,
      abTestConfig,
      trackingConfig,
      budget,
      tags,
      approvalRequired
    });
    
    logger.info('Campaign created successfully', { campaignId: campaign.id, name });
    res.status(201).json(campaign);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to create campaign', { error: errorMessage, body: req.body });
    res.status(500).json({
      error: 'Failed to create campaign',
      message: errorMessage
    });
  }
});

// Get Campaign Details
app.get('/api/campaigns/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const campaign = await campaignService.getCampaignById(id);
    
    if (!campaign) {
      return res.status(404).json({
        error: 'Campaign not found',
        message: `Campaign with ID ${id} does not exist`
      });
    }
    
    res.json(campaign);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get campaign', { error: errorMessage, campaignId: req.params.id });
    res.status(500).json({
      error: 'Failed to get campaign',
      message: errorMessage
    });
  }
});

// Update Campaign
app.put('/api/campaigns/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    
    const campaign = await campaignService.updateCampaign(id, updateData);
    
    if (!campaign) {
      return res.status(404).json({
        error: 'Campaign not found',
        message: `Campaign with ID ${id} does not exist`
      });
    }
    
    logger.info('Campaign updated successfully', { campaignId: id });
    res.json(campaign);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to update campaign', { error: errorMessage, campaignId: req.params.id });
    res.status(500).json({
      error: 'Failed to update campaign',
      message: errorMessage
    });
  }
});

// Delete Campaign
app.delete('/api/campaigns/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const success = await campaignService.deleteCampaign(id);
    
    if (!success) {
      return res.status(404).json({
        error: 'Campaign not found',
        message: `Campaign with ID ${id} does not exist`
      });
    }
    
    logger.info('Campaign deleted successfully', { campaignId: id });
    res.json({ success: true, message: 'Campaign deleted successfully' });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to delete campaign', { error: errorMessage, campaignId: req.params.id });
    res.status(500).json({
      error: 'Failed to delete campaign',
      message: errorMessage
    });
  }
});

// Launch Campaign
app.post('/api/campaigns/:id/launch', async (req, res) => {
  try {
    const { id } = req.params;
    const campaign = await campaignService.launchCampaign(id);
    
    if (!campaign) {
      return res.status(404).json({
        error: 'Campaign not found',
        message: `Campaign with ID ${id} does not exist`
      });
    }
    
    logger.info('Campaign launched successfully', { campaignId: id });
    res.json({ 
      success: true, 
      message: 'Campaign launched successfully',
      campaign
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to launch campaign', { error: errorMessage, campaignId: req.params.id });
    res.status(500).json({
      error: 'Failed to launch campaign',
      message: errorMessage
    });
  }
});

// Pause Campaign
app.post('/api/campaigns/:id/pause', async (req, res) => {
  try {
    const { id } = req.params;
    const campaign = await campaignService.pauseCampaign(id);
    
    if (!campaign) {
      return res.status(404).json({
        error: 'Campaign not found',
        message: `Campaign with ID ${id} does not exist`
      });
    }
    
    logger.info('Campaign paused successfully', { campaignId: id });
    res.json({ 
      success: true, 
      message: 'Campaign paused successfully',
      campaign
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to pause campaign', { error: errorMessage, campaignId: req.params.id });
    res.status(500).json({
      error: 'Failed to pause campaign',
      message: errorMessage
    });
  }
});

// Get Campaign Analytics
app.get('/api/campaigns/:id/analytics', async (req, res) => {
  try {
    const { id } = req.params;
    const analytics = await campaignService.getCampaignAnalytics(id);
    
    if (!analytics) {
      return res.status(404).json({
        error: 'Campaign not found',
        message: `Campaign with ID ${id} does not exist`
      });
    }
    
    res.json(analytics);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get campaign analytics', { error: errorMessage, campaignId: req.params.id });
    res.status(500).json({
      error: 'Failed to get campaign analytics',
      message: errorMessage
    });
  }
});

// Get Campaign Interactions
app.get('/api/campaigns/:id/interactions', async (req, res) => {
  try {
    const { id } = req.params;
    
    const interactions = await campaignService.getCampaignInteractions(id);
    
    res.json(interactions);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get campaign interactions', { error: errorMessage, campaignId: req.params.id });
    res.status(500).json({
      error: 'Failed to get campaign interactions',
      message: errorMessage
    });
  }
});

// =============================================
// END CAMPAIGN BUILDER ROUTES
// =============================================

// =============================================
// REFERRAL REWARD ROUTES
// =============================================

// Service Overview
app.get('/api/referral-rewards', async (req, res) => {
  try {
    res.json({
      message: 'Referral Reward System - Complete referral lifecycle management',
      features: [
        'Referral intake with conflict declaration enforcement',
        'Bulk order validation and qualification',
        'Incentive trigger creation and reward calculation',
        'Multi-level approval workflow routing',
        'Automated payout computation and processing',
        'Comprehensive clawback management',
        'Advanced analytics and reporting'
      ],
      endpoints: [
        'POST /api/referral-rewards/intake - Submit new referral',
        'POST /api/referral-rewards/validate-order - Validate bulk order',
        'POST /api/referral-rewards/create-trigger - Create incentive trigger',
        'POST /api/referral-rewards/approve/{workflowId} - Process approval',
        'POST /api/referral-rewards/compute-payout - Compute payout',
        'POST /api/referral-rewards/process-payout/{payoutId} - Process payout',
        'POST /api/referral-rewards/clawback/{payoutId} - Initiate clawback',
        'GET /api/referral-rewards/analytics - Get analytics',
        'GET /api/referral-rewards/referrals - List all referrals',
        'GET /api/referral-rewards/workflows - List workflows',
        'GET /api/referral-rewards/payouts - List payouts',
        'GET /api/referral-rewards/clawbacks - List clawbacks'
      ]
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get referral rewards overview', { error: errorMessage });
    res.status(500).json({
      error: 'Failed to get referral rewards overview',
      message: errorMessage
    });
  }
});

// Intake Referral
app.post('/api/referral-rewards/intake', async (req, res) => {
  try {
    const referralData = req.body;
    
    const referral = await referralRewardService.intakeReferral(referralData);
    
    logger.info('Referral intake completed via API', { referralId: referral.referralId });
    
    res.status(201).json({
      success: true,
      message: 'Referral intake completed successfully',
      referral
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to intake referral via API', { error: errorMessage, body: req.body });
    res.status(500).json({
      error: 'Failed to intake referral',
      message: errorMessage
    });
  }
});

// Validate Bulk Order
app.post('/api/referral-rewards/validate-order', async (req, res) => {
  try {
    const orderData = req.body;
    
    const validation = await referralRewardService.validateBulkOrder(orderData);
    
    logger.info('Bulk order validation completed via API', { 
      validationId: validation.validationId,
      status: validation.validationStatus,
      score: validation.qualificationScore
    });
    
    res.json({
      success: true,
      message: 'Bulk order validation completed',
      validation
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to validate bulk order via API', { error: errorMessage, body: req.body });
    res.status(500).json({
      error: 'Failed to validate bulk order',
      message: errorMessage
    });
  }
});

// Create Incentive Trigger
app.post('/api/referral-rewards/create-trigger', async (req, res) => {
  try {
    const triggerData = req.body;
    
    const trigger = await referralRewardService.createIncentiveTrigger(triggerData);
    
    logger.info('Incentive trigger created via API', { 
      triggerId: trigger.triggerId,
      rewardAmount: trigger.calculatedReward.netReward
    });
    
    res.status(201).json({
      success: true,
      message: 'Incentive trigger created successfully',
      trigger
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to create incentive trigger via API', { error: errorMessage, body: req.body });
    res.status(500).json({
      error: 'Failed to create incentive trigger',
      message: errorMessage
    });
  }
});

// Route for Approval
app.post('/api/referral-rewards/route-approval/:referralId', async (req, res) => {
  try {
    const { referralId } = req.params;
    
    const workflow = await referralRewardService.routeForApproval(referralId);
    
    logger.info('Approval workflow created via API', { 
      workflowId: workflow.workflowId,
      referralId,
      maxLevel: workflow.maxLevel
    });
    
    res.status(201).json({
      success: true,
      message: 'Approval workflow created successfully',
      workflow
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to route for approval via API', { error: errorMessage, referralId: req.params.referralId });
    res.status(500).json({
      error: 'Failed to route for approval',
      message: errorMessage
    });
  }
});

// Process Approval
app.post('/api/referral-rewards/approve/:workflowId', async (req, res) => {
  try {
    const { workflowId } = req.params;
    const { level, decision, approverUserId, comments } = req.body;
    
    const workflow = await referralRewardService.processApproval(workflowId, level, decision, approverUserId, comments);
    
    logger.info('Approval processed via API', { 
      workflowId,
      level,
      decision,
      finalStatus: workflow.approvalStatus
    });
    
    res.json({
      success: true,
      message: 'Approval processed successfully',
      workflow
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to process approval via API', { error: errorMessage, workflowId: req.params.workflowId, body: req.body });
    res.status(500).json({
      error: 'Failed to process approval',
      message: errorMessage
    });
  }
});

// Compute Payout
app.post('/api/referral-rewards/compute-payout', async (req, res) => {
  try {
    const { referralId, payoutDetails } = req.body;
    
    const payout = await referralRewardService.computePayout(referralId, payoutDetails);
    
    logger.info('Payout computed via API', { 
      payoutId: payout.payoutId,
      referralId,
      amount: payout.payoutAmount
    });
    
    res.status(201).json({
      success: true,
      message: 'Payout computed successfully',
      payout
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to compute payout via API', { error: errorMessage, body: req.body });
    res.status(500).json({
      error: 'Failed to compute payout',
      message: errorMessage
    });
  }
});

// Process Payout
app.post('/api/referral-rewards/process-payout/:payoutId', async (req, res) => {
  try {
    const { payoutId } = req.params;
    
    const payout = await referralRewardService.processPayout(payoutId);
    
    logger.info('Payout processing initiated via API', { 
      payoutId,
      status: payout.payoutStatus,
      confirmationNumber: payout.confirmationNumber
    });
    
    res.json({
      success: true,
      message: 'Payout processing initiated',
      payout
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to process payout via API', { error: errorMessage, payoutId: req.params.payoutId });
    res.status(500).json({
      error: 'Failed to process payout',
      message: errorMessage
    });
  }
});

// Initiate Clawback
app.post('/api/referral-rewards/clawback/:payoutId', async (req, res) => {
  try {
    const { payoutId } = req.params;
    const { reason, initiatedBy, description } = req.body;
    
    const clawback = await referralRewardService.initiateClawback(payoutId, reason, initiatedBy, description);
    
    logger.info('Clawback initiated via API', { 
      clawbackId: clawback.clawbackId,
      payoutId,
      reason,
      amount: clawback.clawbackAmount
    });
    
    res.status(201).json({
      success: true,
      message: 'Clawback initiated successfully',
      clawback
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to initiate clawback via API', { error: errorMessage, payoutId: req.params.payoutId, body: req.body });
    res.status(500).json({
      error: 'Failed to initiate clawback',
      message: errorMessage
    });
  }
});

// Process Clawback
app.post('/api/referral-rewards/process-clawback/:clawbackId', async (req, res) => {
  try {
    const { clawbackId } = req.params;
    
    const clawback = await referralRewardService.processClawback(clawbackId);
    
    logger.info('Clawback processing initiated via API', { 
      clawbackId,
      status: clawback.clawbackStatus,
      method: clawback.recoveryMethod
    });
    
    res.json({
      success: true,
      message: 'Clawback processing initiated',
      clawback
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to process clawback via API', { error: errorMessage, clawbackId: req.params.clawbackId });
    res.status(500).json({
      error: 'Failed to process clawback',
      message: errorMessage
    });
  }
});

// Get Analytics
app.get('/api/referral-rewards/analytics', async (req, res) => {
  try {
    const analytics = await referralRewardService.getReferralAnalytics();
    
    logger.info('Retrieved referral analytics via API', { 
      totalReferrals: analytics.totalReferrals,
      totalRewardsPaid: analytics.totalRewardsPaid
    });
    
    res.json(analytics);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get referral analytics via API', { error: errorMessage });
    res.status(500).json({
      error: 'Failed to get referral analytics',
      message: errorMessage
    });
  }
});

// List All Referrals
app.get('/api/referral-rewards/referrals', async (req, res) => {
  try {
    const { status, referrerCustomerId, limit = 50, offset = 0 } = req.query;
    
    let referrals = referralRewardService.getAllReferrals();
    
    // Apply filters
    if (status) {
      const workflows = referralRewardService.getAllWorkflows();
      const filteredReferralIds = workflows
        .filter(w => w.approvalStatus === status)
        .map(w => w.referralId);
      referrals = referrals.filter(r => filteredReferralIds.includes(r.referralId));
    }
    
    if (referrerCustomerId) {
      referrals = referrals.filter(r => r.referrerCustomerId === referrerCustomerId);
    }
    
    // Apply pagination
    const startIndex = parseInt(offset as string);
    const limitCount = parseInt(limit as string);
    const paginatedReferrals = referrals.slice(startIndex, startIndex + limitCount);
    
    res.json({
      referrals: paginatedReferrals,
      metadata: {
        total: referrals.length,
        limit: limitCount,
        offset: startIndex,
        hasMore: startIndex + limitCount < referrals.length
      }
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get referrals via API', { error: errorMessage, query: req.query });
    res.status(500).json({
      error: 'Failed to get referrals',
      message: errorMessage
    });
  }
});

// List All Workflows
app.get('/api/referral-rewards/workflows', async (req, res) => {
  try {
    const { status, currentLevel } = req.query;
    
    let workflows = referralRewardService.getAllWorkflows();
    
    // Apply filters
    if (status) {
      workflows = workflows.filter(w => w.approvalStatus === status);
    }
    
    if (currentLevel) {
      workflows = workflows.filter(w => w.currentLevel === parseInt(currentLevel as string));
    }
    
    res.json({
      workflows,
      metadata: {
        total: workflows.length
      }
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get workflows via API', { error: errorMessage, query: req.query });
    res.status(500).json({
      error: 'Failed to get workflows',
      message: errorMessage
    });
  }
});

// List All Payouts
app.get('/api/referral-rewards/payouts', async (req, res) => {
  try {
    const { status, method } = req.query;
    
    let payouts = referralRewardService.getAllPayouts();
    
    // Apply filters
    if (status) {
      payouts = payouts.filter(p => p.payoutStatus === status);
    }
    
    if (method) {
      payouts = payouts.filter(p => p.payoutMethod === method);
    }
    
    res.json({
      payouts,
      metadata: {
        total: payouts.length,
        totalAmount: payouts.reduce((sum, p) => sum + p.payoutAmount, 0)
      }
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get payouts via API', { error: errorMessage, query: req.query });
    res.status(500).json({
      error: 'Failed to get payouts',
      message: errorMessage
    });
  }
});

// List All Clawbacks
app.get('/api/referral-rewards/clawbacks', async (req, res) => {
  try {
    const { status, reason } = req.query;
    
    let clawbacks = referralRewardService.getAllClawbacks();
    
    // Apply filters
    if (status) {
      clawbacks = clawbacks.filter(c => c.clawbackStatus === status);
    }
    
    if (reason) {
      clawbacks = clawbacks.filter(c => c.clawbackReason === reason);
    }
    
    res.json({
      clawbacks,
      metadata: {
        total: clawbacks.length,
        totalAmount: clawbacks.reduce((sum, c) => sum + c.clawbackAmount, 0)
      }
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get clawbacks via API', { error: errorMessage, query: req.query });
    res.status(500).json({
      error: 'Failed to get clawbacks',
      message: errorMessage
    });
  }
});

// Get Specific Referral
app.get('/api/referral-rewards/referrals/:referralId', async (req, res) => {
  try {
    const { referralId } = req.params;
    
    const referral = referralRewardService.getReferral(referralId);
    
    if (!referral) {
      return res.status(404).json({
        error: 'Referral not found',
        message: `No referral found with ID: ${referralId}`
      });
    }
    
    res.json(referral);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get referral via API', { error: errorMessage, referralId: req.params.referralId });
    res.status(500).json({
      error: 'Failed to get referral',
      message: errorMessage
    });
  }
});

// =============================================
// END REFERRAL REWARD ROUTES
// =============================================

// ==================== DYNAMIC PRICING AND LOYALTY ENDPOINTS ====================

// Calculate Dynamic Pricing
app.post('/api/dynamic-pricing/calculate', async (req, res) => {
  try {
    const pricingRequest = req.body;
    const result = await dynamicPricingService.calculateDynamicPricing(pricingRequest);
    
    logger.info('Dynamic pricing calculated via API', { 
      calculationId: result.calculationId,
      customerId: result.customerId,
      originalTotal: result.originalTotal,
      finalTotal: result.finalTotal,
      totalSavings: result.totalSavings
    });

    res.status(200).json({
      success: true,
      message: 'Dynamic pricing calculated successfully',
      pricing: result
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to calculate dynamic pricing via API', { error: errorMessage, body: req.body });
    res.status(500).json({
      success: false,
      error: 'Failed to calculate dynamic pricing',
      message: errorMessage
    });
  }
});

// Get Customer Loyalty Profile
app.get('/api/dynamic-pricing/loyalty/:customerId', async (req, res) => {
  try {
    const profile = await dynamicPricingService.getCustomerLoyaltyProfile(req.params.customerId);
    
    if (!profile) {
      return res.status(404).json({
        success: false,
        error: 'Customer loyalty profile not found'
      });
    }

    logger.info('Customer loyalty profile retrieved via API', { customerId: req.params.customerId, tier: profile.currentTier });

    res.status(200).json({
      success: true,
      profile
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get customer loyalty profile via API', { error: errorMessage, customerId: req.params.customerId });
    res.status(500).json({
      success: false,
      error: 'Failed to get customer loyalty profile',
      message: errorMessage
    });
  }
});

// Create Customer Loyalty Profile
app.post('/api/dynamic-pricing/loyalty', async (req, res) => {
  try {
    const { customerId, customerName, initialOrderValue } = req.body;
    const profile = await dynamicPricingService.createCustomerLoyaltyProfile(customerId, customerName, initialOrderValue);
    
    logger.info('Customer loyalty profile created via API', { customerId, tier: profile.currentTier });

    res.status(201).json({
      success: true,
      message: 'Customer loyalty profile created successfully',
      profile
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to create customer loyalty profile via API', { error: errorMessage, body: req.body });
    res.status(500).json({
      success: false,
      error: 'Failed to create customer loyalty profile',
      message: errorMessage
    });
  }
});

// Update Customer Order
app.post('/api/dynamic-pricing/loyalty/:customerId/order', async (req, res) => {
  try {
    const orderSummary = req.body;
    const profile = await dynamicPricingService.updateCustomerOrder(req.params.customerId, orderSummary);
    
    logger.info('Customer order updated via API', { 
      customerId: req.params.customerId, 
      orderId: orderSummary.orderId,
      tier: profile.currentTier,
      totalSpent: profile.totalSpent
    });

    res.status(200).json({
      success: true,
      message: 'Customer order updated successfully',
      profile
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to update customer order via API', { error: errorMessage, customerId: req.params.customerId, body: req.body });
    res.status(500).json({
      success: false,
      error: 'Failed to update customer order',
      message: errorMessage
    });
  }
});

// Create Combo Promotion
app.post('/api/dynamic-pricing/combo-promotions', async (req, res) => {
  try {
    const promotionData = req.body;
    const promotion = await dynamicPricingService.createComboPromotion(promotionData);
    
    logger.info('Combo promotion created via API', { 
      promotionId: promotion.promotionId,
      promotionName: promotion.promotionName
    });

    res.status(201).json({
      success: true,
      message: 'Combo promotion created successfully',
      promotion
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to create combo promotion via API', { error: errorMessage, body: req.body });
    res.status(500).json({
      success: false,
      error: 'Failed to create combo promotion',
      message: errorMessage
    });
  }
});

// Get Active Combo Promotions
app.get('/api/dynamic-pricing/combo-promotions', async (req, res) => {
  try {
    const customerTier = req.query.tier as any;
    const promotions = await dynamicPricingService.getActiveComboPromotions(customerTier);
    
    logger.info('Active combo promotions retrieved via API', { count: promotions.length, customerTier });

    res.status(200).json({
      success: true,
      promotions
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get active combo promotions via API', { error: errorMessage });
    res.status(500).json({
      success: false,
      error: 'Failed to get active combo promotions',
      message: errorMessage
    });
  }
});

// Create Volume Rebate
app.post('/api/dynamic-pricing/volume-rebates', async (req, res) => {
  try {
    const rebateData = req.body;
    const rebate = await dynamicPricingService.createVolumeRebate(rebateData);
    
    logger.info('Volume rebate created via API', { 
      rebateId: rebate.rebateId,
      rebateName: rebate.rebateName
    });

    res.status(201).json({
      success: true,
      message: 'Volume rebate created successfully',
      rebate
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to create volume rebate via API', { error: errorMessage, body: req.body });
    res.status(500).json({
      success: false,
      error: 'Failed to create volume rebate',
      message: errorMessage
    });
  }
});

// Calculate Volume Rebate
app.post('/api/dynamic-pricing/volume-rebates/calculate', async (req, res) => {
  try {
    const { customerId, period, products } = req.body;
    const result = await dynamicPricingService.calculateVolumeRebate(customerId, period, products);
    
    logger.info('Volume rebate calculated via API', { 
      customerId,
      period,
      rebateAmount: result.rebateAmount,
      applicableRebates: result.applicableRebates.length
    });

    res.status(200).json({
      success: true,
      message: 'Volume rebate calculated successfully',
      result
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to calculate volume rebate via API', { error: errorMessage, body: req.body });
    res.status(500).json({
      success: false,
      error: 'Failed to calculate volume rebate',
      message: errorMessage
    });
  }
});

// Create Reactivation Offer
app.post('/api/dynamic-pricing/reactivation-offers', async (req, res) => {
  try {
    const offerData = req.body;
    const offer = await dynamicPricingService.createReactivationOffer(offerData);
    
    logger.info('Reactivation offer created via API', { 
      offerId: offer.offerId,
      offerName: offer.offerName
    });

    res.status(201).json({
      success: true,
      message: 'Reactivation offer created successfully',
      offer
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to create reactivation offer via API', { error: errorMessage, body: req.body });
    res.status(500).json({
      success: false,
      error: 'Failed to create reactivation offer',
      message: errorMessage
    });
  }
});

// Get Eligible Reactivation Offers
app.get('/api/dynamic-pricing/reactivation-offers/:customerId', async (req, res) => {
  try {
    const offers = await dynamicPricingService.getEligibleReactivationOffers(req.params.customerId);
    
    logger.info('Eligible reactivation offers retrieved via API', { 
      customerId: req.params.customerId,
      count: offers.length
    });

    res.status(200).json({
      success: true,
      offers
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get eligible reactivation offers via API', { error: errorMessage, customerId: req.params.customerId });
    res.status(500).json({
      success: false,
      error: 'Failed to get eligible reactivation offers',
      message: errorMessage
    });
  }
});

// Get Loyalty Analytics
app.get('/api/dynamic-pricing/analytics/loyalty', async (req, res) => {
  try {
    const analytics = await dynamicPricingService.getLoyaltyAnalytics();
    
    logger.info('Loyalty analytics retrieved via API', { 
      totalCustomers: analytics.totalCustomers,
      totalSpent: analytics.totalSpent
    });

    res.status(200).json({
      success: true,
      analytics
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get loyalty analytics via API', { error: errorMessage });
    res.status(500).json({
      success: false,
      error: 'Failed to get loyalty analytics',
      message: errorMessage
    });
  }
});

// Get Promotion Analytics
app.get('/api/dynamic-pricing/analytics/promotions', async (req, res) => {
  try {
    const analytics = await dynamicPricingService.getPromotionAnalytics();
    
    logger.info('Promotion analytics retrieved via API', { 
      totalComboPromotions: analytics.comboPromotions.totalPromotions,
      totalReactivationOffers: analytics.reactivationOffers.totalOffers
    });

    res.status(200).json({
      success: true,
      analytics
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get promotion analytics via API', { error: errorMessage });
    res.status(500).json({
      success: false,
      error: 'Failed to get promotion analytics',
      message: errorMessage
    });
  }
});

// =============================================
// ERROR HANDLERS AND SERVER STARTUP
// =============================================

// 404 handler
app.use(notFoundHandler);

// Error handler
app.use(errorHandler);

// Start server
app.listen(PORT, () => {
  logger.info(`CRM Service started successfully`, {
    port: PORT,
    environment: process.env.NODE_ENV || 'development',
    features: [
      'Lead Management',
      'Customer Profiles', 
      'Engagement Tracking',
      'Health Scoring',
      'Churn Prediction',
      'Bulk Operations',
      'Analytics',
      'Dynamic Pricing',
      'Loyalty Management',
      'Combo Promotions',
      'Volume Rebates',
      'Reactivation Offers'
    ]
  });
});

export default app;
