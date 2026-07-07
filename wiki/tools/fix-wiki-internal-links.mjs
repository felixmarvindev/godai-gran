#!/usr/bin/env node
/** Fix wiki-internal links: strip erroneous wiki/ prefix inside wiki/ */
import fs from "fs";
import path from "path";

const wiki = path.resolve("wiki");

const replacements = [
  ["./wiki/STATE.md", "./STATE.md"],
  ["./wiki/AGENTS.md", "./AGENTS.md"],
  ["./wiki/BRAIN.md", "./BRAIN.md"],
  ["./wiki/architecture/", "./architecture/"],
  ["./wiki/product/", "./product/"],
  ["./wiki/operations/", "./operations/"],
  ["./wiki/security/", "./security/"],
  ["./wiki/commercial/", "./commercial/"],
  ["./wiki/compliance/", "./compliance/"],
  ["./wiki/ecosystem/", "./ecosystem/"],
  ["./wiki/ux/", "./ux/"],
  ["./wiki/adr/", "./adr/"],
  ["./wiki/api/", "./api/"],
  ["./wiki/sprints/", "./sprints/"],
  ["./wiki/tasks/", "./tasks/"],
  ["./wiki/content/", "./content/"],
  ["./wiki/templates/", "./templates/"],
  ["./wiki/verification/", "./verification/"],
  ["./wiki/sources/", "./sources/"],
  ["`wiki/sprints/`", "`sprints/`"],
  ["under `wiki/sprints/`", "under `sprints/`"],
  ["Relevant spec in `docs/`", "Relevant spec in `wiki/` (this tree)"],
  ["`tasks/INDEX.md`", "`tasks/INDEX.md`"],
];

function walk(dir, files = []) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) walk(p, files);
    else if (/\.(md|yml|yaml)$/.test(name)) files.push(p);
  }
  return files;
}

let n = 0;
for (const file of walk(wiki)) {
  let text = fs.readFileSync(file, "utf8");
  const orig = text;
  for (const [a, b] of replacements) text = text.split(a).join(b);
  if (text !== orig) {
    fs.writeFileSync(file, text);
    n++;
  }
}
console.log(`Fixed ${n} wiki files`);
