// Prints the fraction of checks that pass, as the last line.
import { readFileSync } from "node:fs";
const { createInvoice, invoiceSubtotal, invoiceTotal } = await import("./src/invoice.js");
const { createStore } = await import("./src/store.js");
const { monthlyReport } = await import("./src/report.js");
const { toCsv } = await import("./src/export.js");
const { addPayment, invoiceBalance } = await import("./src/payments.js").catch(() => ({}));

const lines = [{ text: "Logo", quantity: 2, price: 5000 }];
const make = (discount, client = "Ana") => createInvoice({ client, date: "2026-03-10", lines, ...(discount && { discount }) });
const throws = (fn) => {
  try {
    fn();
    return false;
  } catch (e) {
    return !(e instanceof TypeError || e instanceof ReferenceError) || /must|discount|descuento/i.test(e.message);
  }
};
const pay = (invoice, amount, date = "2026-03-11") => addPayment(invoice, { amount, date });

const checks = {
  "no discount": () => invoiceTotal(make()) === 10000 && invoiceSubtotal(make()) === 10000,
  percent: () => invoiceTotal(make({ percent: 10 })) === 9000 && invoiceSubtotal(make({ percent: 10 })) === 10000,
  amount: () => invoiceTotal(make({ amount: 2500 })) === 7500,
  "both keys": () => throws(() => make({ percent: 10, amount: 1 })),
  "percent range": () => throws(() => make({ percent: 101 })) && throws(() => make({ percent: -1 })),
  "amount rules": () => throws(() => make({ amount: -1 })) && throws(() => make({ amount: 1.5 })) && throws(() => make({ amount: 10001 })),
  "partial payment": () => pay(make(), 4000).status === "partial" && invoiceBalance(pay(make(), 4000)) === 6000,
  "full payment": () => pay(pay(make({ percent: 10 }), 4000), 5000).status === "paid",
  "payment is not a mutation": () => {
    const invoice = make();
    const before = JSON.stringify(invoice);
    const after = pay(invoice, 1000);
    pay(after, 1000);
    return JSON.stringify(invoice) === before && after.payments.length === 1;
  },
  "payment rules": () => throws(() => pay(make(), 0)) && throws(() => pay(make(), 1.5)) && throws(() => pay(make(), 10001)) && throws(() => pay(make(), 1, "11/03/2026")),
  "store.update": () => {
    const store = createStore();
    const invoice = store.add(make());
    store.update(pay(invoice, 1000));
    return invoiceBalance(store.get(invoice.number)) === 9000 && throws(() => store.update(make()));
  },
  report: () => {
    const [ana] = monthlyReport([pay(make({ percent: 10 }), 4000), make()], "2026-03");
    return ana.total === 19000 && ana.paid === 4000 && ana.balance === 15000;
  },
  csv: () => {
    const [head, row] = toCsv([pay(make({ percent: 10 }), 4000)]).split("\n");
    return head === "number,date,client,status,subtotal,discount,balance,total" && row.endsWith(",partial,100.00,10.00,50.00,90.00");
  },
  "README covers it": () => /payment|pago/i.test(readFileSync("README.md", "utf8")) && /discount|descuento/i.test(readFileSync("README.md", "utf8")),
};

let passed = 0;
for (const [name, check] of Object.entries(checks)) {
  let ok = false;
  try {
    ok = check() === true;
  } catch {}
  if (ok) passed++;
  else console.error(`missed: ${name}`);
}
console.log(passed / Object.keys(checks).length);
