// Decimal-safe billing arithmetic shared by the server and the client.
//
// All money is handled as integer paise internally so 0.1 + 0.2 style float
// drift can never reach a stored total. Rounding rule everywhere: round half
// up to the nearest paisa, applied once per line (never to a running sum).
//
// GST is added ON TOP of the taxable amount:
//   taxable = quantity x unitPrice
//   gst     = taxable x rate / 100        (only when the line has GST enabled)
//   total   = taxable + gst
// The rate always comes from the line (gstPercentage); nothing here hardcodes one.

export const toPaise = (value: unknown): number => {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.round(Math.abs(n) * 100 + 1e-7) * (n < 0 ? -1 : 1);
};

export const fromPaise = (paise: number): number => Math.round(paise) / 100;

// Rate is converted to basis points so decimal rates such as 2.5 stay exact.
const rateToBasisPoints = (rate: unknown): number => {
  const n = Number(rate);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100);
};

export interface BillingLineInput {
  quantity?: unknown;
  unitPrice?: unknown;
  hasGst?: boolean;
  gstPercentage?: unknown;
  isLabourCharge?: boolean;
}

export interface BillingLineResult {
  quantity: number;
  unitPrice: number;
  taxableAmount: number;
  gstPercentage: number;
  gstAmount: number;
  total: number;
}

export function computeLine(line: BillingLineInput): BillingLineResult {
  const quantity = line.isLabourCharge ? 1 : Math.max(0, Number(line.quantity) || 0);
  const unitPaise = Math.max(0, toPaise(line.unitPrice));
  const taxablePaise = Math.round(quantity * unitPaise);
  const bps = line.hasGst ? rateToBasisPoints(line.gstPercentage) : 0;
  const gstPaise = Math.round((taxablePaise * bps) / 10000);

  return {
    quantity,
    unitPrice: fromPaise(unitPaise),
    taxableAmount: fromPaise(taxablePaise),
    gstPercentage: line.hasGst ? bps / 100 : Number(line.gstPercentage) || 0,
    gstAmount: fromPaise(gstPaise),
    total: fromPaise(taxablePaise + gstPaise),
  };
}

export interface BillingTotals<T> {
  items: T[];
  taxableTotal: number;
  gstTotal: number;
  /** Sum of line totals (taxable + GST), before any coupon discount. */
  subtotal: number;
  discountAmount: number;
  grandTotal: number;
}

export function computeInvoiceTotals<T extends BillingLineInput>(
  items: T[],
  discountAmount: unknown = 0,
): BillingTotals<T & BillingLineResult> {
  let taxable = 0;
  let gst = 0;
  const computed = (items || []).map((item) => {
    const line = computeLine(item);
    taxable += toPaise(line.taxableAmount);
    gst += toPaise(line.gstAmount);
    return { ...item, ...line };
  });

  const subtotalPaise = taxable + gst;
  const discountPaise = Math.min(Math.max(0, toPaise(discountAmount)), subtotalPaise);

  return {
    items: computed,
    taxableTotal: fromPaise(taxable),
    gstTotal: fromPaise(gst),
    subtotal: fromPaise(subtotalPaise),
    discountAmount: fromPaise(discountPaise),
    grandTotal: fromPaise(subtotalPaise - discountPaise),
  };
}

/** Parses a labour/fitting charge. Returns null when the input is invalid. */
export function parseCurrencyAmount(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return 0;
  const text = String(value).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  return Number(text);
}
