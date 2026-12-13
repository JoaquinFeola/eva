# facturas

A small library for a freelancer's invoices. Plain JavaScript modules, no dependencies, Node 20 or later.

- `src/money.js`: amounts are integers in cents.
- `src/invoice.js`: creates invoices and adds up their lines.
- `src/store.js`: keeps invoices in memory.
- `src/report.js`: monthly totals per client.
- `src/export.js`: CSV export.

## Use

```js
import { createInvoice } from "./src/invoice.js";
import { createStore } from "./src/store.js";
import { toCsv } from "./src/export.js";

const store = createStore();
store.add(createInvoice({ client: "Ana", date: "2026-03-10", lines: [{ text: "Logo", quantity: 1, price: 15000 }] }));
console.log(toCsv(store.all()));
```
