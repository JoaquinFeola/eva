let nextNumber = 1;

export function createInvoice({ client, date, lines }) {
  if (!client) throw new Error("An invoice needs a client.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("The date must be YYYY-MM-DD.");
  if (!lines?.length) throw new Error("An invoice needs at least one line.");
  return { number: nextNumber++, client, date, lines, status: "draft" };
}

export function invoiceTotal(invoice) {
  return invoice.lines.reduce((sum, line) => sum + line.quantity * line.price, 0);
}
