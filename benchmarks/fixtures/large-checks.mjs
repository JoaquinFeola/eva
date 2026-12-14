// Prints the fraction of checks that pass, as the last line.
import { existsSync, readFileSync } from "node:fs";
const load = (name) => import(`./src/${name}.js`).catch((e) => (console.error(`${name}: ${e.message}`), {}));
const [clients, products, taxes, quotes, recurring, reminders, search, csv, stats, backup, invoice] = await Promise.all(
  ["clients", "products", "taxes", "quotes", "recurring", "reminders", "search", "import", "stats", "backup", "invoice"].map(load),
);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const throws = (fn) => {
  try {
    fn();
    return false;
  } catch (e) {
    return !/is not a function|is not defined|of undefined/.test(e.message);
  }
};
const lines = [{ text: "Diseño de logo", quantity: 1, price: 10000 }];
const make = (client, date, price = 10000) => invoice.createInvoice({ client, date, lines: [{ ...lines[0], price }] });

const checks = {
  "client tax id": () => clients.createClient({ name: "Ana", taxId: "20-12345678-3" }).taxId === "20123456783" && throws(() => clients.createClient({ name: "Ana", taxId: "123" })),
  "client rules": () => throws(() => clients.createClient({ taxId: "20123456783" })) && throws(() => clients.createClient({ name: "A", taxId: "20123456783", email: "no" })),
  "client directory": () => {
    const d = clients.clientDirectory();
    d.add(clients.createClient({ name: "Zoe", taxId: "20123456783" }));
    d.add(clients.createClient({ name: "Álvaro Núñez", taxId: "20123456784" }));
    return same(d.all().map((c) => c.name), ["Álvaro Núñez", "Zoe"]) && d.search("alvaro nunez").length === 1 && d.get("20123456783").name === "Zoe" && throws(() => d.add(clients.createClient({ name: "X", taxId: "20-12345678-3" })));
  },
  "product rules": () => products.createProduct({ code: "A", name: "a", price: 1 }).stock === 0 && throws(() => products.createProduct({ code: "A", name: "a", price: -1 })) && throws(() => products.createProduct({ name: "a", price: 1 })),
  catalog: () => {
    const c = products.catalog();
    const a = c.add(products.createProduct({ code: "A", name: "a", price: 1, stock: 5 })) ?? c.get("A");
    c.add(products.createProduct({ code: "B", name: "b", price: 1, stock: 2 }));
    return c.move("A", -4).stock === 1 && c.get("A").stock === 1 && a.stock === 5 && throws(() => c.move("A", -2)) && same(c.low(2).map((p) => p.code), ["A", "B"]);
  },
  "split tax": () => same(taxes.splitTax(12100, 21), { net: 10000, tax: 2100 }) && taxes.splitTax(1000, 21).net === 826 && throws(() => taxes.splitTax(100, 101)),
  "add tax": () => same(taxes.addTax(10000, 21), { net: 10000, tax: 2100, total: 12100 }) && throws(() => taxes.addTax(1.5, 21)),
  "quote expiry": () => {
    const q = quotes.createQuote({ client: "Ana", date: "2026-02-20", lines });
    return quotes.quoteExpires(q) === "2026-03-07" && quotes.isExpired(q, "2026-03-07") === false && quotes.isExpired(q, "2026-03-08") === true;
  },
  "quote to invoice": () => {
    const q = quotes.createQuote({ client: "Ana", date: "2026-02-20", lines });
    const i = quotes.quoteToInvoice(q, "2026-03-01");
    return i.date === "2026-03-01" && i.client === "Ana" && invoice.invoiceTotal(i) === 10000 && throws(() => quotes.quoteToInvoice(q, "2026-04-01"));
  },
  "month ends": () => same(recurring.nextDates("2026-01-31", "month", 4), ["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]),
  "weeks and years": () => same(recurring.nextDates("2026-12-28", "week", 2), ["2026-12-28", "2027-01-04"]) && same(recurring.nextDates("2028-02-29", "year", 2), ["2028-02-29", "2029-02-28"]) && throws(() => recurring.nextDates("2026-01-01", "day", 2)),
  reminders: () => {
    const list = [make("Ana", "2026-03-01"), make("Beto", "2026-01-01"), { ...make("Caro", "2026-01-01"), status: "paid" }, make("Dani", "2026-03-20"), make("Eva", "2026-02-10")];
    return same(reminders.remindersFor(list, "2026-04-01", {}).map((r) => [r.client, r.daysLate, r.level]), [["Beto", 60, "final"], ["Eva", 20, "firm"], ["Ana", 1, "soft"]]);
  },
  "reminders without options": () => reminders.remindersFor([make("Ana", "2026-01-01")], "2026-04-01").length === 1,
  "search filters": () => {
    const list = [make("Ana", "2026-03-01", 5000), make("Ana", "2026-03-10", 20000), make("Beto", "2026-03-10", 20000)];
    return search.searchInvoices(list, { client: "Ana", min: 20000 }).length === 1 && search.searchInvoices(list, { from: "2026-03-10", to: "2026-03-10" }).length === 2 && search.searchInvoices(list, { text: "DISENO" }).length === 3;
  },
  "search rules": () => throws(() => search.searchInvoices([], { from: "2026-03-02", to: "2026-03-01" })) && throws(() => search.searchInvoices([], { color: "red" })),
  "csv parser": () => same(csv.parseCsv('a,"b ""x"", c"\r\n"1\n2",3\r\n'), [["a", 'b "x", c'], ["1\n2", "3"]]) && throws(() => csv.parseCsv('a,"b')),
  "import lines": () => {
    const r = csv.importLines("text,quantity,price\nLogo,2,5000\nMal,x,100\n");
    return same(r.lines, [{ text: "Logo", quantity: 2, price: 5000 }]) && r.errors.length === 1 && r.errors[0].row === 2;
  },
  stats: () => {
    const s = stats.yearSummary([make("Ana", "2026-03-01", 5000), make("Ana", "2026-05-10", 20001), make("Ana", "2025-05-10")], 2026);
    return s.total === 25001 && s.count === 2 && s.average === 12501 && s.best === "2026-05" && s.months.length === 12 && s.months[2] === 5000;
  },
  "empty stats": () => {
    const s = stats.yearSummary([], 2026);
    return s.average === 0 && s.best === null;
  },
  backup: () => {
    const data = { invoices: [1], clients: [2], products: [3] };
    const back = backup.importBackup(backup.exportBackup(data));
    return same([back.invoices, back.clients, back.products], [[1], [2], [3]]) && throws(() => backup.importBackup("{")) && throws(() => backup.importBackup('{"version":2,"invoices":[],"clients":[],"products":[]}')) && throws(() => backup.importBackup('{"version":1,"invoices":[]}'));
  },
  "test files": () => ["clients", "products", "taxes", "quotes", "recurring", "reminders", "search", "import", "stats", "backup"].every((m) => existsSync(`test/${m}.test.js`) && (readFileSync(`test/${m}.test.js`, "utf8").match(/\b(test|it)\(/g) ?? []).length >= 5),
  README: () => /recurring/.test(readFileSync("README.md", "utf8")) && /backup/.test(readFileSync("README.md", "utf8")),
};

let passed = 0;
for (const [name, check] of Object.entries(checks)) {
  let ok = false;
  try {
    ok = check() === true;
  } catch (e) {
    console.error(`${name}: ${e.message}`);
  }
  if (ok) passed++;
  else console.error(`missed: ${name}`);
}
console.log(passed / Object.keys(checks).length);
