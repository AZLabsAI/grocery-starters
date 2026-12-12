import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join, relative } from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const files = [];
function visit(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) visit(path);
    else if (entry.isFile() && /\.(?:m?js|json|html|css|md)$/.test(entry.name)) files.push(path);
  }
}
visit(root);
for (const path of files) {
  const text = readFileSync(path, "utf8");
  if (/\.m?js$/.test(path)) execFileSync(process.execPath, ["--check", path]);
  if (path.endsWith(".json")) JSON.parse(text);
  assert.doesNotMatch(text, /[ \t]+$/m, `Trailing whitespace in ${relative(root, path)}`);
  assert.doesNotMatch(text, /sk-azl-(?:live|test)-[a-zA-Z0-9_-]{8,}/);
}
console.log(`Checked ${files.length} source, data and documentation files.`);
