import express, { Request, Response } from 'express';
import { COIService } from '../services/coiService';
import {
  COIDeclaration,
  COIQuery,
  ApprovalAction,
  ResolutionType,
  DeclarationStatus,
  WorkflowType
} from '../types/coi';

const router = express.Router();
const coiService = new COIService();

/**
 * COI Declaration Routes
 */

// Create a new COI declaration
router.post('/declarations', async (req: Request, res: Response) => {
  try {
    const { userId, userRole } = req.body;
    const declarationData = req.body.declaration;

    if (!userId || !userRole || !declarationData) {
      return res.status(400).json({
        error: 'Missing required fields: userId, userRole, declaration'
      });
    }

    const declaration = await coiService.createDeclaration(
      userId,
      userRole,
      declarationData
    );

    res.status(201).json({
      success: true,
      data: declaration
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Failed to create declaration',
      details: error.message
    });
  }
});

// Get declaration by ID
router.get('/declarations/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const declaration = await coiService.getDeclaration(id);

    if (!declaration) {
      return res.status(404).json({
        error: 'Declaration not found'
      });
    }

    res.json({
      success: true,
      data: declaration
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Failed to retrieve declaration',
      details: error.message
    });
  }
});

// Update declaration
router.put('/declarations/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { userId, updates } = req.body;

    if (!userId) {
      return res.status(400).json({
        error: 'Missing required field: userId'
      });
    }

    const declaration = await coiService.updateDeclaration(id, userId, updates);

    res.json({
      success: true,
      data: declaration
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Failed to update declaration',
      details: error.message
    });
  }
});

// Submit declaration for approval
router.post('/declarations/:id/submit', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({
        error: 'Missing required field: userId'
      });
    }

    const result = await coiService.submitDeclaration(id, userId);

    res.json({
      success: true,
      data: result
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Failed to submit declaration',
      details: error.message
    });
  }
});

// Get user declarations
router.get('/users/:userId/declarations', async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const declarations = await coiService.getUserDeclarations(userId);

    res.json({
      success: true,
      data: declarations
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Failed to retrieve user declarations',
      details: error.message
    });
  }
});

// Query declarations
router.post('/declarations/query', async (req: Request, res: Response) => {
  try {
    const query: COIQuery = req.body;
    const result = await coiService.queryDeclarations(query);

    res.json({
      success: true,
      data: result
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Failed to query declarations',
      details: error.message
    });
  }
});

/**
 * Approval Workflow Routes
 */

// Process approval action
router.post('/approvals/:workflowId/process', async (req: Request, res: Response) => {
  try {
    const { workflowId } = req.params;
    const { userId, action, comments } = req.body;

    if (!userId || !action) {
      return res.status(400).json({
        error: 'Missing required fields: userId, action'
      });
    }

    const result = await coiService.processApproval(
      workflowId,
      userId,
      action as ApprovalAction,
      comments
    );

    res.json({
      success: true,
      data: result
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Failed to process approval',
      details: error.message
    });
  }
});

// Get pending workflows for user
router.get('/users/:userId/pending-approvals', async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const workflows = await coiService.getPendingWorkflowsForUser(userId);

    res.json({
      success: true,
      data: workflows
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Failed to retrieve pending approvals',
      details: error.message
    });
  }
});

// Get workflow for declaration
router.get('/declarations/:declarationId/workflow', async (req: Request, res: Response) => {
  try {
    const { declarationId } = req.params;
    const workflow = await coiService.getWorkflowForDeclaration(declarationId);

    if (!workflow) {
      return res.status(404).json({
        error: 'Workflow not found for declaration'
      });
    }

    res.json({
      success: true,
      data: workflow
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Failed to retrieve workflow',
      details: error.message
    });
  }
});

/**
 * Detection and Monitoring Routes
 */

// Initialize monitoring for user
router.post('/monitoring/:userId/initialize', async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    await coiService.initializeMonitoring(userId);

    res.json({
      success: true,
      message: 'Monitoring initialized successfully'
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Failed to initialize monitoring',
      details: error.message
    });
  }
});

// Scan for conflicts for specific user
router.post('/users/:userId/scan-conflicts', async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const conflicts = await coiService.scanForConflicts(userId);

    res.json({
      success: true,
      data: conflicts
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Failed to scan for conflicts',
      details: error.message
    });
  }
});

// Scan all users for conflicts
router.post('/scan-all-conflicts', async (req: Request, res: Response) => {
  try {
    const allConflicts = await coiService.scanAllUsersForConflicts();
    
    // Convert Map to object for JSON serialization
    const conflictsData = Object.fromEntries(allConflicts);

    res.json({
      success: true,
      data: conflictsData
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Failed to scan all users for conflicts',
      details: error.message
    });
  }
});

// Analyze transaction for conflicts
router.post('/analyze-transaction', async (req: Request, res: Response) => {
  try {
    const { userId, transactionData } = req.body;

    if (!userId || !transactionData) {
      return res.status(400).json({
        error: 'Missing required fields: userId, transactionData'
      });
    }

    const analysis = await coiService.analyzeTransaction(userId, transactionData);

    res.json({
      success: true,
      data: analysis
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Failed to analyze transaction',
      details: error.message
    });
  }
});

// Get potential conflicts for user
router.get('/users/:userId/potential-conflicts', async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const conflicts = await coiService.getUserPotentialConflicts(userId);

    res.json({
      success: true,
      data: conflicts
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Failed to retrieve potential conflicts',
      details: error.message
    });
  }
});

// Investigate conflict
router.post('/conflicts/:conflictId/investigate', async (req: Request, res: Response) => {
  try {
    const { conflictId } = req.params;
    const { investigatorId, findings } = req.body;

    if (!investigatorId || !findings) {
      return res.status(400).json({
        error: 'Missing required fields: investigatorId, findings'
      });
    }

    const conflict = await coiService.investigateConflict(
      conflictId,
      investigatorId,
      findings
    );

    res.json({
      success: true,
      data: conflict
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Failed to investigate conflict',
      details: error.message
    });
  }
});

// Resolve conflict
router.post('/conflicts/:conflictId/resolve', async (req: Request, res: Response) => {
  try {
    const { conflictId } = req.params;
    const { resolutionType, description, resolvedBy, actionTaken } = req.body;

    if (!resolutionType || !description || !resolvedBy || !actionTaken) {
      return res.status(400).json({
        error: 'Missing required fields: resolutionType, description, resolvedBy, actionTaken'
      });
    }

    const conflict = await coiService.resolveConflict(
      conflictId,
      resolutionType as ResolutionType,
      description,
      resolvedBy,
      actionTaken
    );

    res.json({
      success: true,
      data: conflict
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Failed to resolve conflict',
      details: error.message
    });
  }
});

/**
 * Blocking and Access Control Routes
 */

// Evaluate operation for blocking
router.post('/evaluate-operation', async (req: Request, res: Response) => {
  try {
    const { userId, userRole, operation, operationData } = req.body;

    if (!userId || !userRole || !operation) {
      return res.status(400).json({
        error: 'Missing required fields: userId, userRole, operation'
      });
    }

    const evaluation = await coiService.evaluateOperation(
      userId,
      userRole,
      operation,
      operationData
    );

    res.json({
      success: true,
      data: evaluation
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Failed to evaluate operation',
      details: error.message
    });
  }
});

// Check for undisclosed conflicts
router.post('/check-undisclosed-conflicts', async (req: Request, res: Response) => {
  try {
    const { userId, entityName } = req.body;

    if (!userId || !entityName) {
      return res.status(400).json({
        error: 'Missing required fields: userId, entityName'
      });
    }

    const result = await coiService.checkForUndisclosedConflicts(userId, entityName);

    res.json({
      success: true,
      data: result
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Failed to check for undisclosed conflicts',
      details: error.message
    });
  }
});

// Create blocking rule
router.post('/blocking-rules', async (req: Request, res: Response) => {
  try {
    const { ruleName, description, conditions, actions, createdBy, options } = req.body;

    if (!ruleName || !description || !conditions || !actions || !createdBy) {
      return res.status(400).json({
        error: 'Missing required fields: ruleName, description, conditions, actions, createdBy'
      });
    }

    const rule = await coiService.createBlockingRule(
      ruleName,
      description,
      conditions,
      actions,
      createdBy,
      options
    );

    res.status(201).json({
      success: true,
      data: rule
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Failed to create blocking rule',
      details: error.message
    });
  }
});

// Get active blocks for user
router.get('/users/:userId/active-blocks', async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const blocks = await coiService.getActiveBlocksForUser(userId);

    res.json({
      success: true,
      data: blocks
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Failed to retrieve active blocks',
      details: error.message
    });
  }
});

// Override block
router.post('/blocks/:blockId/override', async (req: Request, res: Response) => {
  try {
    const { blockId } = req.params;
    const { overrideBy, reason, duration } = req.body;

    if (!overrideBy || !reason) {
      return res.status(400).json({
        error: 'Missing required fields: overrideBy, reason'
      });
    }

    const override = await coiService.overrideBlock(
      blockId,
      overrideBy,
      reason,
      duration
    );

    res.json({
      success: true,
      data: override
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Failed to override block',
      details: error.message
    });
  }
});

/**
 * Statistics and Dashboard Routes
 */

// Get COI statistics
router.get('/statistics', async (req: Request, res: Response) => {
  try {
    const statistics = await coiService.getCOIStatistics();

    res.json({
      success: true,
      data: statistics
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Failed to retrieve COI statistics',
      details: error.message
    });
  }
});

// Get user dashboard
router.get('/users/:userId/dashboard', async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const dashboard = await coiService.getUserDashboard(userId);

    res.json({
      success: true,
      data: dashboard
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Failed to retrieve user dashboard',
      details: error.message
    });
  }
});

/**
 * Health check and system routes
 */

// Health check
router.get('/health', async (req: Request, res: Response) => {
  try {
    res.json({
      success: true,
      status: 'healthy',
      timestamp: new Date().toISOString(),
      service: 'COI Management System'
    });
  } catch (error: any) {
    res.status(500).json({
      error: 'Health check failed',
      details: error.message
    });
  }
});

export default router;
