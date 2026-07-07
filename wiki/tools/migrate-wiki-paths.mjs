#!/usr/bin/env node
/**
 * One-time path migration: docs/wiki/adr/wiki/sprints/etc. → wiki/
 */
import fs from "fs";
import path from "path";

const root = path.resolve(".");

const replacements = [
  ["../adr/", "../adr/"],
  ["../adr/", "../adr/"],
  ["wiki/adr/", "wiki/adr/"],
  ["wiki/architecture/", "wiki/architecture/"],
  ["wiki/product/", "wiki/product/"],
  ["wiki/operations/", "wiki/operations/"],
  ["wiki/security/", "wiki/security/"],
  ["wiki/commercial/", "wiki/commercial/"],
  ["wiki/compliance/", "wiki/compliance/"],
  ["wiki/ecosystem/", "wiki/ecosystem/"],
  ["wiki/ux/", "wiki/ux/"],
  ["../wiki/architecture/", "../architecture/"],
  ["../wiki/product/", "../product/"],
  ["../wiki/operations/", "../operations/"],
  ["../wiki/security/", "../security/"],
  ["../wiki/commercial/", "../commercial/"],
  ["../wiki/compliance/", "../compliance/"],
  ["../wiki/ecosystem/", "../ecosystem/"],
  ["../wiki/ux/", "../ux/"],
  ["../", "../"],
  ["wiki/sprints/sprint-", "wiki/sprints/sprint-"],
  ["wiki/sprints/", "wiki/sprints/"],
  ["wiki/api/godai-v1.yaml", "wiki/api/godai-v1.yaml"],
  ["wiki/api/", "wiki/api/"],
  ["./wiki/BRAIN.md", "./wiki/BRAIN.md"],
  ["./wiki/STATE.md", "./wiki/STATE.md"],
  ["./wiki/AGENTS.md", "./wiki/AGENTS.md"],
  ["[BRAIN.md](./wiki/BRAIN.md)", "[BRAIN.md](./wiki/BRAIN.md)"],
  ["[STATE.md](./wiki/STATE.md)", "[STATE.md](./wiki/STATE.md)"],
  ["[AGENTS.md](./wiki/AGENTS.md)", "[AGENTS.md](./wiki/AGENTS.md)"],
  ["`wiki/content/`", "`wiki/content/`"],
  ["specs under `wiki/`", "specs under `wiki/`"],
  ["specs in `wiki/`", "specs in `wiki/`"],
  ["+ `wiki/`", "+ `wiki/`"],
  ["under wiki/", "under wiki/"],
  [
    "gran/project/` (`apps/` + `packages/` + `wiki/`)",
    "gran/project/` (`apps/` + `packages/` + `wiki/`)",
  ],
];

const exts = new Set([".md", ".yml", ".yaml", ".ts", ".prisma", ".mjs", ".cjs"]);

function walk(dir, files = []) {
  for (const name of fs.readdirSync(dir)) {
    if (name === "node_modules" || name === ".git") continue;
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, files);
    else if (exts.has(path.extname(name))) files.push(p);
  }
  return files;
}

let changed = 0;
for (const file of walk(root)) {
  let text = fs.readFileSync(file, "utf8");
  let orig = text;
  for (const [from, to] of replacements) {
    text = text.split(from).join(to);
  }
  if (text !== orig) {
    fs.writeFileSync(file, text);
    changed++;
    console.log("updated:", path.relative(root, file));
  }
}

console.log(`Done. ${changed} files updated.`);
