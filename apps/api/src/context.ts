// GraphQL Context
import { Request, Response } from 'express';

export interface GraphQLContext {
  req: Request;
  res: Response;
  user?: any;
  dataSources: {
    db: any;
    contacts: any;
    users: any;
    query: (sql: string, params?: any[]) => Promise<{ rows: any[] }>;
  };
}

// Alias for compatibility
export type Context = GraphQLContext;

export function createContext(req: Request, res: Response): GraphQLContext {
  return {
    req,
    res,
    user: (req as any).user,
    dataSources: {
      db: null, // Mock database connection
      contacts: { findById: () => null },
      users: { findById: () => null },
      query: () => Promise.resolve({ rows: [] })
    }
  };
}