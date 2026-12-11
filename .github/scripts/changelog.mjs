// Validates changelog/<version>.md files and prepares the release for the
// version in plugin.json. No dependencies: runs on the runner's Node.
//
//   node .github/scripts/changelog.mjs            validate only
//   node .github/scripts/changelog.mjs release    validate + write outputs
//
// Each changelog file is the source of truth for one version, so the
// landing page can read the same folder to build docs per version.

import { readFileSync, readdirSync, writeFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const dir = join(root, "changelog");
const manifest = join(root, "plugins/eva/.claude-plugin/plugin.json");
const SEMVER = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;
const REQUIRED = ["version", "date", "title"];

function parse(file) {
  const text = readFileSync(join(dir, file), "utf8").replace(/\r\n/g, "\n");
  const match = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) throw new Error(`${file}: missing frontmatter`);
  const meta = {};
  for (const line of match[1].split("\n")) {
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (kv) meta[kv[1]] = kv[2].trim();
  }
  for (const key of REQUIRED) {
    if (!meta[key]) throw new Error(`${file}: frontmatter needs "${key}"`);
  }
  if (`${meta.version}.md` !== file) throw new Error(`${file}: version "${meta.version}" does not match the file name`);
  if (!SEMVER.test(meta.version)) throw new Error(`${file}: "${meta.version}" is not semver`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.date)) throw new Error(`${file}: date must be YYYY-MM-DD`);
  const body = match[2].trim();
  if (!body) throw new Error(`${file}: empty notes`);
  return { meta, body };
}

const errors = [];
const entries = new Map();
for (const file of readdirSync(dir).filter((f) => f.endsWith(".md"))) {
  try {
    const entry = parse(file);
    entries.set(entry.meta.version, entry);
  } catch (e) {
    errors.push(e.message);
  }
}

const version = JSON.parse(readFileSync(manifest, "utf8")).version;
if (!entries.has(version) && !errors.some((e) => e.startsWith(`${version}.md`))) {
  errors.push(`plugin.json is at ${version} but changelog/${version}.md does not exist`);
}

if (errors.length) {
  for (const e of errors) console.error(`::error::${e}`);
  process.exit(1);
}
console.log(`changelog ok: ${entries.size} versions, current ${version}`);

if (process.argv[2] === "release") {
  const { meta, body } = entries.get(version);
  const notes = join(process.env.RUNNER_TEMP ?? root, "release-notes.md");
  writeFileSync(notes, `${body}\n`);
  const out = [
    `version=${version}`,
    `tag=v${version}`,
    `title=v${version} · ${meta.title}`,
    `notes=${notes}`,
    `prerelease=${version.includes("-")}`,
  ].join("\n");
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${out}\n`);
  else console.log(out);
}
