import assert from "node:assert/strict";
import { computeInvoiceTotals, computeLine, parseCurrencyAmount } from "../shared/billing";

// Spec example: taxable 1000 @ 18% => GST 180, total 1180
const a = computeInvoiceTotals([{ quantity: 1, unitPrice: 1000, hasGst: true, gstPercentage: 18 }]);
assert.equal(a.taxableTotal, 1000);
assert.equal(a.gstTotal, 180);
assert.equal(a.grandTotal, 1180);

// GST off => nothing added; GST never applied twice when recomputed
const b = computeInvoiceTotals([{ quantity: 2, unitPrice: 500, hasGst: false, gstPercentage: 18 }]);
assert.equal(b.gstTotal, 0);
assert.equal(b.grandTotal, 1000);
const again = computeInvoiceTotals(a.items);
assert.equal(again.grandTotal, 1180);

// Decimal safety: 3 x 0.10 @ 18% must not drift
const c = computeLine({ quantity: 3, unitPrice: 0.1, hasGst: true, gstPercentage: 18 });
assert.equal(c.taxableAmount, 0.3);
assert.equal(c.gstAmount, 0.05);
assert.equal(c.total, 0.35);

// Fractional rate (2.5%) and discount
const d = computeInvoiceTotals([{ quantity: 1, unitPrice: 999.99, hasGst: true, gstPercentage: 2.5 }], 100);
assert.equal(d.gstTotal, 25);
assert.equal(d.grandTotal, 924.99);

// Labour is a flat amount (qty forced to 1); GST optional
const e = computeLine({ quantity: 9, unitPrice: 250, isLabourCharge: true, hasGst: true, gstPercentage: 18 });
assert.equal(e.total, 295);

// Currency parsing
assert.equal(parseCurrencyAmount("0"), 0);
assert.equal(parseCurrencyAmount("150.5"), 150.5);
assert.equal(parseCurrencyAmount("-5"), null);
assert.equal(parseCurrencyAmount("abc"), null);
assert.equal(parseCurrencyAmount("1.234"), null);

console.log("billing tests passed");
