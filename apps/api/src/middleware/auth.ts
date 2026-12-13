import type { RequestHandler } from 'express';
import { roleSchema, uuid, type Actor } from '@actionharbor/shared';
import type { Database } from '../database/client.js';
import { AppError, databaseError } from '../utils/errors.js';
import { ScopedRepository } from '../repositories/scoped.js';
declare module 'express-serve-static-core' {
  interface Request {
    actor: Actor;
    repo: ScopedRepository;
    authUserId: string;
  }
}
export function authenticate(db: Database): RequestHandler {
  return async (req, _res, next) => {
    const token = req.headers.authorization?.match(/^Bearer ([^\s]+)$/)?.[1];
    if (!token) throw new AppError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
    const { data, error } = await db.auth.getUser(token);
    if (error || !data.user)
      throw new AppError(401, 'INVALID_SESSION', 'Your session is invalid or expired.');
    req.authUserId = data.user.id;
    next();
  };
}
export function authorize(db: Database): RequestHandler {
  return async (req, _res, next) => {
    const organizationId = uuid.parse(req.headers['x-organization-id']);
    const { data, error } = await db
      .from('organization_members')
      .select('role')
      .eq('user_id', req.authUserId)
      .eq('organization_id', organizationId)
      .eq('status', 'active')
      .maybeSingle();
    if (error) databaseError(error);
    if (!data)
      throw new AppError(403, 'NO_MEMBERSHIP', 'You do not have access to this workspace.');
    const role = roleSchema.parse(data.role);
    let customerId: string | null = null;
    if (role === 'customer') {
      const result = await db
        .from('customers')
        .select('id')
        .eq('organization_id', organizationId)
        .eq('user_id', req.authUserId)
        .single();
      if (result.error || !result.data)
        throw new AppError(
          403,
          'CUSTOMER_NOT_LINKED',
          'Ask your workspace administrator to link your customer account.',
        );
      customerId = String(result.data.id);
    }
    req.actor = { userId: req.authUserId, organizationId, role, customerId };
    req.repo = new ScopedRepository(db, req.actor);
    next();
  };
}
