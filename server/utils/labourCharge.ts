import type { NextFunction, Request, Response } from 'express';

// Labour / fitting charges are financial data. Only these roles may read or
// write them. Everyone else (workers = Service Staff, inventory, HR, and
// unauthenticated callers) is denied by default, in the API itself, so the
// restriction holds even when the frontend is bypassed.
const LABOUR_CHARGE_ROLES = new Set(['Admin', 'Manager', 'Sales Executive']);

export const LABOUR_CHARGE_KEY = 'labourCharge';

export function canViewLabourCharge(role?: string | null): boolean {
  return !!role && LABOUR_CHARGE_ROLES.has(role);
}

export function requestCanViewLabourCharge(req: Request): boolean {
  return canViewLabourCharge((req as any).session?.userRole);
}

function stripKey(value: any, seen: WeakSet<object>): any {
  if (value === null || typeof value !== 'object') return value;
  if (seen.has(value)) return value;
  seen.add(value);

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) value[i] = stripKey(value[i], seen);
    return value;
  }
  // Mongoose documents expose toJSON; serialise them first so nested
  // populated documents are covered as well.
  if (typeof value.toJSON === 'function' && !(value instanceof Date)) {
    return stripKey(value.toJSON(), seen);
  }
  if (value instanceof Date || Buffer.isBuffer(value)) return value;

  for (const key of Object.keys(value)) {
    if (key === LABOUR_CHARGE_KEY) {
      delete value[key];
    } else {
      value[key] = stripKey(value[key], seen);
    }
  }
  return value;
}

// Mounted on /api: removes `labourCharge` from every JSON response unless the
// authenticated session belongs to a permitted role.
export function labourChargeResponseFilter(req: Request, res: Response, next: NextFunction) {
  if (requestCanViewLabourCharge(req)) return next();

  const originalJson = res.json.bind(res);
  res.json = ((body?: any) => originalJson(stripKey(body, new WeakSet()))) as typeof res.json;
  next();
}
