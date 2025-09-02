import { Request } from 'express';

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email?: string;
    permissions?: string[];
    roles?: string[];
  };
}
