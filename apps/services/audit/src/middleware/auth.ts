import { Request, Response, NextFunction } from 'express';
import { logger } from '@apent/common';

interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
  };
}

export const authenticateToken = (req: AuthRequest, res: Response, next: NextFunction): void => {
  try {
    // Extract user information from headers (simplified for demonstration)
    const userId = req.header('X-User-Id');
    const userEmail = req.header('X-User-Email');

    if (!userId || !userEmail) {
      res.status(401).json({
        success: false,
        error: 'Authentication required. Please provide X-User-Id and X-User-Email headers.'
      });
      return;
    }

    // In production, validate JWT token here
    req.user = {
      id: userId,
      email: userEmail
    };

    logger.debug(`Authenticated user: ${userId}`);
    next();
  } catch (error) {
    logger.error('Authentication error:', error);
    res.status(401).json({
      success: false,
      error: 'Invalid authentication'
    });
  }
};
