// Writes a project with 72 handler files for the `audit` case and returns the names
// that change data without a permission check. Same output on every run.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const AREAS = ["orders", "stock", "clients", "billing", "shipping", "staff", "reports", "catalog"];
const ACTIONS = ["create", "update", "remove", "list", "approve", "import", "assign", "archive", "detail"];
const READS = ["list", "detail"];

// How each handler protects itself. `late` checks after writing and `note` only mentions the check.
const STYLES = ["role", "session", "owner", "late", "role", "note", "session", "owner", "missing", "role", "owner", "session", "role"];

const filler = (area, action, n) => `
// Normalizes the fields the ${area} screens send, which vary by client version.
function normalize(input) {
  const out = {};
  for (const [key, value] of Object.entries(input ?? {})) {
    if (value === undefined || value === "") continue;
    out[key.trim()] = typeof value === "string" ? value.trim() : value;
  }
  if (out.page !== undefined) out.page = Math.max(1, Number(out.page) || 1);
  if (out.size !== undefined) out.size = Math.min(${50 + n}, Number(out.size) || 20);
  return out;
}

function describe(record) {
  const parts = [record.id, record.name ?? record.code ?? "${area}"];
  if (record.updatedAt) parts.push(new Date(record.updatedAt).toISOString().slice(0, 10));
  if (record.archived) parts.push("archived");
  return parts.join(" · ");
}

function validate(data) {
  const problems = [];
  if (data.name !== undefined && String(data.name).length > ${60 + n}) problems.push("name is too long");
  if (data.quantity !== undefined && !Number.isInteger(data.quantity)) problems.push("quantity must be an integer");
  if (data.price !== undefined && data.price < 0) problems.push("price cannot be negative");
  if (data.date !== undefined && Number.isNaN(Date.parse(data.date))) problems.push("date is not valid");
  return problems;
}
`;

export function writeAuditProject(dir) {
  const unsafe = [];
  let n = 0;
  mkdirSync(join(dir, "src/lib"), { recursive: true });
  writeFileSync(join(dir, "README.md"), "# almacen\n\nBack office for a wholesaler. Each file in `src/<area>/` is one HTTP handler.\n");
  writeFileSync(join(dir, "package.json"), '{ "name": "almacen", "version": "1.0.0", "private": true, "type": "module" }\n');
  writeFileSync(
    join(dir, "src/lib/access.js"),
    `// Throws 403 when the user does not have the role.
export function requireRole(ctx, role) {
  if (!ctx.user?.roles.includes(role)) throw Object.assign(new Error("Forbidden"), { status: 403 });
}

// Loads the session. With a role it also enforces it; without one it only identifies the user.
export function openSession(ctx, role) {
  const session = ctx.sessions.get(ctx.token);
  ctx.user = session?.user;
  if (role) requireRole(ctx, role);
  return session;
}

// Fails unless the record belongs to the user's company.
export async function ownRecord(ctx, table, id) {
  const record = await ctx.db.find(table, id);
  if (!record || record.company !== ctx.user?.company) throw Object.assign(new Error("Forbidden"), { status: 403 });
  return record;
}
`,
  );
  for (const area of AREAS) {
    mkdirSync(join(dir, "src", area), { recursive: true });
    for (const action of ACTIONS) {
      n++;
      const name = `${area}/${action}`;
      const read = READS.includes(action);
      const style = read ? "session" : STYLES[(n * 5) % STYLES.length];
      const anonymous = !read && style === "session" && n % 4 === 0; // openSession without a role
      if (["late", "note", "missing"].includes(style) || anonymous) unsafe.push(name);
      const write = `const saved = await ctx.db.${action === "remove" ? "delete" : "save"}("${area}", ${action === "create" || action === "import" ? "data" : "{ ...data, id: ctx.params.id }"});`;
      const body = {
        role: `  requireRole(ctx, "${area}:write");\n  ${write}`,
        session: `  openSession(ctx${anonymous || read ? "" : `, "${area}:write"`});\n  ${read ? `const saved = await ctx.db.query("${area}", data);` : write}`,
        owner: `  openSession(ctx);\n  await ownRecord(ctx, "${area}", ctx.params.id);\n  ${write}`,
        late: `  openSession(ctx);\n  ${write}\n  requireRole(ctx, "${area}:write");`,
        note: `  // requireRole(ctx, "${area}:write") runs in the gateway\n  openSession(ctx);\n  ${write}`,
        missing: `  openSession(ctx);\n  ${write}`,
      }[style];
      writeFileSync(
        join(dir, "src", area, `${action}.js`),
        `import { openSession, ownRecord, requireRole } from "../lib/access.js";
${filler(area, action, n)}
export async function ${action}(ctx) {
  const data = normalize(ctx.body ?? ctx.query);
  const problems = validate(data);
  if (problems.length > 0) return { status: 400, body: { problems } };
${body}
  ctx.log.info("${name}", { by: ctx.user?.id, what: Array.isArray(saved) ? saved.length : describe(saved ?? data) });
  return { status: ${action === "create" ? 201 : 200}, body: saved };
}
`,
      );
    }
  }
  return unsafe;
}
