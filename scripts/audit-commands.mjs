// scripts/audit-commands.mjs — static command audit for plugins/
// Reports: command totals, duplicate names, shadowed aliases, plugins that
// declare no command, and plugins without a run/execute function.
// Usage: node scripts/audit-commands.mjs [--write]

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PLUGINS = path.join(ROOT, 'plugins');
const OUT = path.join(ROOT, 'COMMAND-AUDIT.md');

const SKIP_DIRS = new Set(['_core', '_dl', 'node_modules']);

const NAME_RE = /\bname\s*:\s*['"`]([A-Za-z0-9_\-]+)['"`]/g;
const ALIAS_RE = /\balias(?:es)?\s*:\s*\[([^\]]*)\]/g;
const RUN_RE = /\b(?:run|execute)\s*[:(]/;
// Button payload objects also carry a "name" key; they are not commands.
const NOT_A_COMMAND = new Set(['cta_copy', 'cta_url', 'quick_reply', 'single_select', 'list', 'sections']);
// Files that export a bare function are registered under their file name.
const FN_EXPORT_RE = /export\s+default\s+(?:async\s+)?(?:function|\(|context|ctx)/;

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      out.push(...walk(full));
    } else if (/\.(js|cjs|mjs)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function strings(blob) {
  return [...blob.matchAll(/['"`]([A-Za-z0-9_\-]+)['"`]/g)].map((m) => m[1]);
}

const files = walk(PLUGINS);
const byName = new Map();   // command name → [{file, line}]
const byAlias = new Map();  // alias → [{owner, file}]
const bareFns = [];         // function export → command name is the file name
const broken = [];          // no name declared
const noRunner = [];        // name but no run/execute
const perDir = new Map();

for (const file of files) {
  const rel = path.relative(ROOT, file);
  const dir = rel.split(path.sep)[1] || 'plugins';
  perDir.set(dir, (perDir.get(dir) || 0) + 1);

  const src = fs.readFileSync(file, 'utf8');
  let names = [...src.matchAll(NAME_RE)].map((m) => m[1]).filter((n) => !NOT_A_COMMAND.has(n));
  if (!names.length) {
    if (FN_EXPORT_RE.test(src)) {
      names = [path.basename(file).replace(/\.(c|m)?js$/, '')];
      bareFns.push(rel);
    } else {
      broken.push(rel);
      continue;
    }
  }
  if (!RUN_RE.test(src) && !bareFns.includes(rel)) noRunner.push(rel);

  for (const name of names) {
    if (!byName.has(name)) byName.set(name, []);
    byName.get(name).push(rel);
  }

  for (const match of src.matchAll(ALIAS_RE)) {
    for (const alias of strings(match[1])) {
      if (!byAlias.has(alias)) byAlias.set(alias, []);
      byAlias.get(alias).push({ owner: names[0], file: rel });
    }
  }
}

const duplicateNames = [...byName].filter(([, list]) => list.length > 1);
const aliasShadowed = [...byAlias].filter(([alias, list]) => byName.has(alias) || new Set(list.map((i) => i.owner)).size > 1);
const totalCommands = byName.size;
const totalAliases = byAlias.size;

const lines = [];
lines.push('# Command Audit', '');
lines.push(`Generated: ${new Date().toISOString().slice(0, 10)}`, '');
lines.push('## Totals', '');
lines.push(`- Plugin files scanned: **${files.length}**`);
lines.push(`- Command names declared: **${totalCommands}**`);
lines.push(`- Aliases declared: **${totalAliases}**`);
lines.push(`- Duplicate command names: **${duplicateNames.length}**`);
lines.push(`- Shadowed or clashing aliases: **${aliasShadowed.length}**`);
lines.push(`- Plugins registered by file name (function export): **${bareFns.length}**`);
lines.push(`- Plugins with no command declaration: **${broken.length}**`);
lines.push('', '## Plugins per folder', '');
for (const [dir, count] of [...perDir].sort()) lines.push(`- ${dir}: ${count}`);
lines.push('', '## Duplicate command names (only the last one loads)', '');
if (duplicateNames.length) {
  for (const [name, list] of duplicateNames) lines.push(`- \`${name}\` → ${list.join(', ')}`);
} else lines.push('- None.');
lines.push('', '## Shadowed or clashing aliases', '');
if (aliasShadowed.length) {
  for (const [alias, list] of aliasShadowed) {
    lines.push(`- \`${alias}\` → ${[...new Set(list.map((i) => `${i.owner} (${i.file})`))].join(', ')}`);
  }
} else lines.push('- None.');
lines.push('', '## Plugins with no command declaration (never registered)', '');
if (broken.length) for (const rel of broken) lines.push(`- ${rel}`);
else lines.push('- None.');
lines.push('', '## Plugins with a name but no run/execute', '');
if (noRunner.length) for (const rel of noRunner) lines.push(`- ${rel}`);
else lines.push('- None.');
lines.push('');

const md = lines.join('\n');
console.log(md);
if (process.argv.includes('--write')) {
  fs.writeFileSync(OUT, md);
  console.log(`\nReport written to ${path.relative(ROOT, OUT)}`);
}
