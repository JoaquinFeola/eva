Agregá descuentos y pagos parciales a las facturas. No me hagas preguntas, implementalo completo:

- `createInvoice` acepta `discount` opcional: `{ percent: 10 }` o `{ amount: 5000 }` (centavos). Rechazá con un error las dos claves juntas, porcentajes fuera de 0 a 100, montos negativos o no enteros, y montos mayores al subtotal.
- `invoiceSubtotal(invoice)` nueva en `src/invoice.js`: la suma sin descuento. `invoiceTotal` pasa a devolver el total con descuento.
- `src/payments.js` nuevo: `addPayment(invoice, { amount, date })` devuelve una factura nueva sin modificar la original, con el pago en `payments`. Rechazá montos que no sean enteros positivos, fechas que no sean YYYY-MM-DD y pagos que superen lo que falta. `invoiceBalance(invoice)` devuelve lo que falta pagar. El `status` queda en `partial` si falta algo y en `paid` si no.
- `store.update(invoice)`: reemplaza la factura con ese número y falla si no existe.
- `monthlyReport` suma `paid` y `balance` a cada cliente, además de `total`.
- `toCsv` suma las columnas `subtotal`, `discount` y `balance` después de `status` y antes de `total`, en ese orden, con el mismo formato de dinero.
