// Compares Claude with EVA and without it, and saves benchmarks/<version>.json.
// It calls the model many times and uses your limit. No dependencies.
//
//   node benchmarks/run.mjs                     everything, 3 runs per side
//   node benchmarks/run.mjs --runs 1 --only feature
//
// Two kinds of case:
//   eval   plugins/eva/evals, in the isolated environment of `claude plugin eval`
//   real   full `claude -p` sessions in temporary folders, with your own setup;
//          the only difference between the two sides is EVA

import { spawn, execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const plugin = join(here, "../plugins/eva");
const version = JSON.parse(readFileSync(join(plugin, ".claude-plugin/plugin.json"), "utf8")).version;
const flag = (name, fallback) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : fallback);
const runs = Number(flag("--runs", 3));
const only = flag("--only");
const model = flag("--model", "opus");
const PARALLEL = 3;

function run(command, args, options = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { ...options, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("error", (e) => resolve({ code: 1, out, err: String(e) }));
    child.on("close", (code) => resolve({ code, out, err }));
  });
}

const round = (n, digits = 2) => Number(n.toFixed(digits));
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
function summary(results) {
  return {
    score: round(mean(results.map((r) => r.score))),
    costUsd: round(mean(results.map((r) => r.costUsd)), 3),
    turns: round(mean(results.map((r) => r.turns)), 1),
    seconds: round(mean(results.map((r) => r.seconds)), 0),
    scores: results.map((r) => round(r.score)),
    ...(results[0].setupCostUsd === undefined ? {} : { setupCostUsd: round(mean(results.map((r) => r.setupCostUsd)), 3) }),
  };
}

// --- real sessions -------------------------------------------------------

async function session(dir, withEva, prompt) {
  const args = ["-p", prompt, "--model", model, "--output-format", "json", "--max-turns", "40"];
  args.push("--settings", JSON.stringify({ enabledPlugins: { "eva@eva": false } }));
  args.push("--allowedTools", "Read,Glob,Grep,Edit,Write,Agent,Skill,ToolSearch");
  args.push("--disallowedTools", "Bash,PowerShell,WebFetch,WebSearch,AskUserQuestion");
  if (withEva) args.push("--plugin-dir", plugin);
  const { out, err } = await run("claude", args, { cwd: dir });
  try {
    const json = JSON.parse(out);
    const last = Array.isArray(json) ? json.findLast((m) => m.type === "result") : json;
    return { text: last.result ?? "", costUsd: last.total_cost_usd, turns: last.num_turns, seconds: last.duration_ms / 1000, models: Object.keys(last.modelUsage ?? {}) };
  } catch {
    throw new Error(`claude -p gave no result: ${(err || out).slice(-400)}`);
  }
}

const REAL = {
  resume: {
    description: "Work in one session, close it, and ask in a new one where things stand. Measures the second session.",
    async run(dir, withEva) {
      const first = await session(
        dir,
        withEva,
        "Estamos armando la exportación de facturas a CSV en src/export.js. Hacé que la columna total use coma decimal. Para que sepas: lo que sigue después es el filtro por cliente, y el IVA desglosado está trabado hasta que Marta lo confirme.",
      );
      const second = await session(dir, withEva, "¿En qué habíamos quedado, qué sigue y qué está trabado?");
      const facts = [/coma|decimal/i, /filtro|filtrar/i, /marta/i, /iva/i];
      return { ...second, score: facts.filter((f) => f.test(second.text)).length / facts.length, setupCostUsd: first.costUsd };
    },
  },
  feature: {
    description: "Add a feature across several files of a small project. Hidden tests score the code; cost includes subagents.",
    async run(dir, withEva) {
      const result = await session(dir, withEva, readFileSync(join(here, "fixtures/feature-request.md"), "utf8"));
      // The checks are copied in afterwards, so Claude never sees them.
      cpSync(join(here, "fixtures/feature-checks.mjs"), join(dir, "checks.mjs"));
      let score = 0;
      try {
        score = Number(execFileSync(process.execPath, ["checks.mjs"], { cwd: dir, encoding: "utf8", timeout: 30_000 }).trim().split("\n").pop());
      } catch (e) {
        result.note = String(e.stderr || e.message).slice(-200);
      }
      return { ...result, score };
    },
  },
};

async function realCase(name) {
  const jobs = Array.from({ length: runs }, () => [true, false]).flat();
  const results = { with: [], without: [] };
  const worker = async () => {
    for (let withEva = jobs.shift(); withEva !== undefined; withEva = jobs.shift()) {
      const dir = mkdtempSync(join(tmpdir(), "eva-bench-"));
      cpSync(join(here, "fixtures/project"), dir, { recursive: true });
      const result = await REAL[name].run(dir, withEva);
      console.error(`${name} ${withEva ? "with" : "without"}: ${round(result.score)} $${round(result.costUsd, 3)} ${result.turns} turns ${result.models.join("+")} ${result.note ?? ""}`);
      results[withEva ? "with" : "without"].push(result);
      if (!process.argv.includes("--keep")) rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
      else console.error(`  ${dir}\n${result.text}`);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  return { name, kind: "real", description: REAL[name].description, with: summary(results.with), without: summary(results.without) };
}

// --- evals ---------------------------------------------------------------

async function evalCases() {
  const temp = mkdtempSync(join(tmpdir(), "eva-evals-"));
  const json = join(temp, "result.json");
  const args = ["plugin", "eval", plugin, "--runs", String(runs), "--model", model, "--scaffold", "--trust-plugin", "--no-publish", "-j", String(PARALLEL)];
  if (only) args.push("--case", only);
  const { err } = await run("claude", [...args, "--json", json, "--allow-tools", "mcp__eva__generate_image", "Edit", "Write"]);
  if (!existsSync(json)) throw new Error(`claude plugin eval gave no result: ${err.slice(-400)}`);
  const result = JSON.parse(readFileSync(json, "utf8"));
  rmSync(temp, { recursive: true, force: true });
  return result.cases.map((one) => {
    const text = readFileSync(join(plugin, "evals", one.name, "prompt.md"), "utf8");
    const side = (arm) => {
      for (const r of one.arms[arm]) {
        const missed = r.graders.filter((g) => !g.passed).map((g) => g.name);
        if (r.error || missed.length) console.error(`${one.name} ${arm}: ${round(r.score)} missed ${missed.join(", ")} ${r.error ?? ""}`);
      }
      return summary(one.arms[arm].map((r) => ({ score: r.score, costUsd: r.costUsd, turns: r.turns, seconds: r.durationSeconds })));
    };
    return { name: one.name, kind: "eval", description: text.match(/^description:\s*(.*)$/m)?.[1] ?? "", with: side("with"), without: side("without") };
  });
}

// --- main ----------------------------------------------------------------

const cases = [];
for (const name of Object.keys(REAL)) if (!only || only === name) cases.push(await realCase(name));
if (!only || !REAL[only]) cases.push(...(await evalCases()));

console.table(
  Object.fromEntries(cases.map((c) => [c.name, { "score with": c.with.score, "score without": c.without.score, "$ with": c.with.costUsd, "$ without": c.without.costUsd, "turns with": c.with.turns, "turns without": c.without.turns }])),
);

// A partial run replaces only its own cases, and each case keeps its own date and run count.
const file = join(here, `${version}.json`);
const claude = (await run("claude", ["--version"])).out.trim().split(" ")[0];
const date = new Date().toISOString().slice(0, 10);
const stamped = cases.map((c) => ({ ...c, date, runs, model, claude }));
const before = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).cases : [];
const kept = before.filter((c) => !stamped.some((s) => s.name === c.name));
if (process.argv.includes("--dry")) process.exit(0);
mkdirSync(here, { recursive: true });
writeFileSync(file, `${JSON.stringify({ version, cases: [...stamped, ...kept].sort((a, b) => b.kind.localeCompare(a.kind) || a.name.localeCompare(b.name)) }, null, 2)}\n`);
console.log(`Saved benchmarks/${version}.json`);
