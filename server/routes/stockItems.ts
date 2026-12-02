import type { Express } from 'express';
import { Product } from '../models/Product';
import { requireAuth, requireAnyPermission } from '../middleware';
import { hasPermission } from '../auth';
import { escapeRegex, handleRouteError } from './helpers';

// Read-only inventory lookup used by every "pick a stock item" field
// (Parts Needed, Create Ticket, Quotations, Service Visits). It never changes
// stock; quantities only move through the existing stock workflows.
//
// Unit price is returned only to roles that may see pricing, so workers who
// pick parts for a ticket get names and availability but no money.

// Category that is always offered, even before any product uses it.
export const DEFAULT_STOCK_CATEGORY = 'Stock Item';

const PICKER_ACCESS: Array<[string, string]> = [
  ['products', 'read'],
  ['customers', 'create'],
  ['quotations', 'create'],
  ['supportTickets', 'create'],
  ['serviceVisits', 'read'],
];

export function registerStockItemRoutes(app: Express) {
  app.get('/api/stock-items', requireAuth, requireAnyPermission(...PICKER_ACCESS), async (req, res) => {
    try {
      const { q, category, inStockOnly } = req.query as Record<string, string>;
      const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);
      const search = (q || '').trim();
      const role = (req as any).session?.userRole as string;
      const canSeePrice = hasPermission(role, 'products', 'read') || hasPermission(role, 'quotations', 'create');

      const query: any = { status: { $ne: 'discontinued' } };
      if (category && category !== 'all') query.category = category;
      if (inStockOnly === 'true') query.stockQty = { $gt: 0 };

      if (search) {
        const rx = new RegExp(escapeRegex(search), 'i');
        query.$or = [
          { productName: rx },
          { brand: rx },
          { model: rx },
          { productId: rx },
          { barcode: rx },
          { hsnNumber: rx },
          { category: rx },
        ];
      }

      const [docs, categoryRows] = await Promise.all([
        Product.find(query).limit(search ? 400 : limit).lean(),
        Product.distinct('category'),
      ]);

      const needle = search.toLowerCase();
      // Higher score = closer match; exact code/name first, then prefixes, then substrings.
      const score = (p: any) => {
        if (!needle) return 0;
        const name = String(p.productName || '').toLowerCase();
        const codes = [p.productId, p.barcode].map((c) => String(c || '').toLowerCase());
        let s = 0;
        if (name === needle || codes.includes(needle)) s += 100;
        if (name.startsWith(needle)) s += 40;
        if (codes.some((c) => c && c.startsWith(needle))) s += 35;
        if (name.includes(needle)) s += 20;
        if (String(p.brand || '').toLowerCase().startsWith(needle)) s += 8;
        if (String(p.model || '').toLowerCase().includes(needle)) s += 4;
        if (String(p.category || '').toLowerCase().includes(needle)) s += 2;
        return s;
      };

      const items = docs
        .map((p: any) => ({ p, s: score(p) }))
        .sort((a, b) => b.s - a.s || String(a.p.productName).localeCompare(String(b.p.productName)))
        .slice(0, limit)
        .map(({ p }: any) => ({
          id: String(p._id),
          name: p.productName,
          sku: p.productId || p.barcode || null,
          barcode: p.barcode || null,
          brand: p.brand || null,
          model: p.model || null,
          category: p.category,
          stockQty: Number(p.stockQty) || 0,
          minStockLevel: Number(p.minStockLevel) || 0,
          status: p.status,
          ...(canSeePrice ? { unitPrice: Number(p.sellingPrice) || 0 } : {}),
        }));

      const categories = Array.from(
        new Set([DEFAULT_STOCK_CATEGORY, ...categoryRows.filter(Boolean)]),
      ).sort((a, b) => String(a).localeCompare(String(b)));

      res.json({ items, categories, total: items.length });
    } catch (error) {
      handleRouteError(res, error, 'Failed to load stock items');
    }
  });

  // Resolve saved selections back to current names/quantities when a record is reopened.
  app.post('/api/stock-items/resolve', requireAuth, requireAnyPermission(...PICKER_ACCESS), async (req, res) => {
    try {
      const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).filter((id: string) => /^[a-f\d]{24}$/i.test(id)) : [];
      if (!ids.length) return res.json({ items: [] });
      const docs = await Product.find({ _id: { $in: ids.slice(0, 200) } }).lean();
      res.json({
        items: docs.map((p: any) => ({
          id: String(p._id),
          name: p.productName,
          sku: p.productId || p.barcode || null,
          category: p.category,
          stockQty: Number(p.stockQty) || 0,
        })),
      });
    } catch (error) {
      handleRouteError(res, error, 'Failed to resolve stock items');
    }
  });
}
