import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { Company, User, UserRole } from '../models';
import { AppError } from '../utils/errors';

export interface AuthPayload {
  userId: string;
  role: UserRole;
  companyId?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        role: UserRole;
        companyId?: string;
        name: string;
        email: string;
        permissions: string[];
      };
    }
  }
}

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : req.cookies?.accessToken;
    if (!token) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const decoded = jwt.verify(token, env.jwtAccessSecret) as AuthPayload;
    const user = await User.findOne({ _id: decoded.userId, isDeleted: false }).lean();
    if (!user || !user.isActive) {
      throw new AppError('Account is inactive or not found', 401, 'ACCOUNT_INACTIVE');
    }

    // Strict tenant check for non-super-admin users
    if (user.role !== 'super_admin') {
      if (!user.companyId) {
        throw new AppError('User is not associated with any company', 403, 'NO_TENANT');
      }
      const company = await Company.findOne({ _id: user.companyId, isDeleted: false }).lean();
      if (!company) {
        throw new AppError('Company not found', 403, 'TENANT_NOT_FOUND');
      }
      if (company.status === 'suspended' || company.status === 'deleted') {
        throw new AppError('Company account is suspended. Contact Skenetic Digital support.', 403, 'TENANT_SUSPENDED');
      }
      if (company.status === 'expired' && !req.path.startsWith('/subscriptions')) {
        throw new AppError('Company subscription has expired. Please renew to continue.', 402, 'SUBSCRIPTION_EXPIRED');
      }
    }

    req.user = {
      id: user._id.toString(),
      role: user.role,
      companyId: user.companyId?.toString(),
      name: user.name,
      email: user.email,
      permissions: user.permissions || [],
    };
    next();
  } catch (err) {
    if (err instanceof AppError) return next(err);
    next(new AppError('Invalid or expired authentication token', 401, 'INVALID_TOKEN'));
  }
}

export function requireRoles(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError('Insufficient permissions for this action', 403, 'FORBIDDEN'));
    }
    next();
  };
}

export function requireTenant(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user?.companyId) {
    return next(new AppError('Tenant context required', 403, 'TENANT_REQUIRED'));
  }
  // Never trust client-supplied companyId
  if (req.body && typeof req.body === 'object' && 'companyId' in req.body) {
    delete req.body.companyId;
  }
  if (req.query && 'companyId' in req.query) {
    delete req.query.companyId;
  }
  next();
}
