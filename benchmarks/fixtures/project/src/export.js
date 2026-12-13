import { invoiceTotal } from "./invoice.js";
import { formatMoney } from "./money.js";

const cell = (value) => (/[",\n;]/.test(String(value)) ? `"${String(value).replaceAll('"', '""')}"` : String(value));

export function toCsv(invoices) {
  const rows = invoices.map((i) => [i.number, i.date, i.client, i.status, formatMoney(invoiceTotal(i))]);
  return [["number", "date", "client", "status", "total"], ...rows].map((row) => row.map(cell).join(",")).join("\n");
}
