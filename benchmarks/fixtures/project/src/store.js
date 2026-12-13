export function createStore() {
  const invoices = new Map();
  return {
    add(invoice) {
      if (invoices.has(invoice.number)) throw new Error(`Invoice ${invoice.number} already exists.`);
      invoices.set(invoice.number, invoice);
      return invoice;
    },
    get: (number) => invoices.get(number),
    all: () => [...invoices.values()],
  };
}
