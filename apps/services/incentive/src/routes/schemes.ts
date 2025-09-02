import { Router, Request, Response } from 'express';
import { IncentiveSchemeService } from '../services/IncentiveSchemeService';
import { logger } from '@apent/common';

const router = Router();
const schemeService = new IncentiveSchemeService();
const routeLogger = logger.child({ service: 'incentive-schemes-routes' });

// GET /api/incentive/schemes - List all schemes with filters
router.get('/', async (req: Request, res: Response) => {
  try {
    const {
      status,
      type,
      search,
      tags,
      page = '1',
      limit = '10'
    } = req.query;

    const filters = {
      status: status as any,
      type: type as any,
      search: search as string,
      tags: tags ? (tags as string).split(',') : undefined,
      page: parseInt(page as string),
      limit: parseInt(limit as string)
    };

    const result = await schemeService.getSchemes(filters);

    res.json({
      success: true,
      data: result.data,
      pagination: result.pagination,
      message: `Retrieved ${result.data.length} incentive schemes`
    });

  } catch (error) {
    routeLogger.error('Error getting schemes', { error: error instanceof Error ? error.message : 'Unknown error' });
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve incentive schemes',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// GET /api/incentive/schemes/:id - Get specific scheme
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    const scheme = await schemeService.getScheme(id);
    
    if (!scheme) {
      return res.status(404).json({
        success: false,
        error: 'Incentive scheme not found'
      });
    }

    res.json({
      success: true,
      data: scheme,
      message: 'Incentive scheme retrieved successfully'
    });

  } catch (error) {
    routeLogger.error('Error getting scheme', { 
      schemeId: req.params.id, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve incentive scheme',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// POST /api/incentive/schemes - Create new scheme
router.post('/', async (req: Request, res: Response) => {
  try {
    const schemeData = req.body;
    
    // Add audit information
    schemeData.createdBy = req.body.createdBy || 'system';
    
    const scheme = await schemeService.createScheme(schemeData);

    res.status(201).json({
      success: true,
      data: scheme,
      message: 'Incentive scheme created successfully'
    });

  } catch (error) {
    routeLogger.error('Error creating scheme', { 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    res.status(400).json({
      success: false,
      error: 'Failed to create incentive scheme',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// PUT /api/incentive/schemes/:id - Update scheme
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    
    // Add audit information
    updateData.updatedBy = req.body.updatedBy || 'system';
    
    const scheme = await schemeService.updateScheme(id, updateData);

    res.json({
      success: true,
      data: scheme,
      message: 'Incentive scheme updated successfully'
    });

  } catch (error) {
    routeLogger.error('Error updating scheme', { 
      schemeId: req.params.id, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    res.status(400).json({
      success: false,
      error: 'Failed to update incentive scheme',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// POST /api/incentive/schemes/:id/activate - Activate scheme
router.post('/:id/activate', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { activatedBy } = req.body;
    
    const scheme = await schemeService.activateScheme(id, activatedBy || 'system');

    res.json({
      success: true,
      data: scheme,
      message: 'Incentive scheme activated successfully'
    });

  } catch (error) {
    routeLogger.error('Error activating scheme', { 
      schemeId: req.params.id, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    res.status(400).json({
      success: false,
      error: 'Failed to activate incentive scheme',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// POST /api/incentive/schemes/:id/deactivate - Deactivate scheme
router.post('/:id/deactivate', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { deactivatedBy, reason } = req.body;
    
    const scheme = await schemeService.deactivateScheme(id, reason || 'Manual deactivation', deactivatedBy || 'system');

    res.json({
      success: true,
      data: scheme,
      message: 'Incentive scheme deactivated successfully'
    });

  } catch (error) {
    routeLogger.error('Error deactivating scheme', { 
      schemeId: req.params.id, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    res.status(400).json({
      success: false,
      error: 'Failed to deactivate incentive scheme',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// GET /api/incentive/schemes/:id/eligibility/:employeeId - Check eligibility
router.get('/:id/eligibility/:employeeId', async (req: Request, res: Response) => {
  try {
    const { id, employeeId } = req.params;
    
    const eligibility = await schemeService.checkEligibility(id, employeeId);

    res.json({
      success: true,
      data: eligibility,
      message: 'Eligibility check completed'
    });

  } catch (error) {
    routeLogger.error('Error checking eligibility', { 
      schemeId: req.params.id,
      employeeId: req.params.employeeId, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    res.status(400).json({
      success: false,
      error: 'Failed to check eligibility',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export { router as schemeRoutes };
