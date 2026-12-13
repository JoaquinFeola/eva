import { invoiceTotal } from "./invoice.js";

// Totals per client for a month such as "2026-03", largest first.
export function monthlyReport(invoices, month) {
  const totals = new Map();
  for (const invoice of invoices) {
    if (!invoice.date.startsWith(month)) continue;
    totals.set(invoice.client, (totals.get(invoice.client) ?? 0) + invoiceTotal(invoice));
  }
  return [...totals].map(([client, total]) => ({ client, total })).sort((a, b) => b.total - a.total);
}
