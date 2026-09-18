// Checks that every pack is internally consistent:
//   - pack.toml's recorded index hash matches index.toml on disk
//   - every file index.toml lists actually exists
//   - every listed file still hashes to what index.toml says
//   - no pack file is missing from the index
//
// Catches a file vanishing or being edited without `packwiz refresh`,
// either of which breaks installs for players.
//
// Run locally:  node .github/scripts/verify-packs.js

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PACKS = process.argv.slice(2);
if (!PACKS.length) {
  // Default: every directory holding a pack.toml.
  for (const e of fs.readdirSync('.', { withFileTypes: true })) {
    if (e.isDirectory() && fs.existsSync(path.join(e.name, 'pack.toml'))) PACKS.push(e.name);
  }
}

const hashFile = (file, algo) =>
  crypto.createHash(algo).update(fs.readFileSync(file)).digest('hex');

// index.toml is a flat list of [[files]] tables; a targeted parse keeps this
// script dependency-free, which matters for a CI step.
function parseIndex(text) {
  const out = [];
  for (const block of text.split('[[files]]').slice(1)) {
    const file = (block.match(/^\s*file\s*=\s*"(.*)"/m) || [])[1];
    const hash = (block.match(/^\s*hash\s*=\s*"(.*)"/m) || [])[1];
    if (file && hash) out.push({ file, hash });
  }
  return out;
}

// Everything packwiz is expected to track, so we can spot files that exist on
// disk but never made it into the index.
function trackedOnDisk(pack) {
  const found = [];
  for (const dir of ['mods', 'resourcepacks', 'shaderpacks']) {
    const abs = path.join(pack, dir);
    if (!fs.existsSync(abs)) continue;
    for (const name of fs.readdirSync(abs)) {
      if (name.startsWith('.')) continue;
      found.push(`${dir}/${name}`);
    }
  }
  return found;
}

let problems = 0;
const fail = (pack, msg) => { console.error(`  FAIL  [${pack}] ${msg}`); problems++; };

for (const pack of PACKS) {
  console.log(`\n=== ${pack} ===`);

  const packToml = fs.readFileSync(path.join(pack, 'pack.toml'), 'utf8');
  const indexName = (packToml.match(/^\s*file\s*=\s*"(.*)"/m) || [])[1] || 'index.toml';
  const algo = (packToml.match(/hash-format\s*=\s*"(.*)"/) || [])[1] || 'sha256';
  const recorded = (packToml.match(/^\s*hash\s*=\s*"(.*)"/m) || [])[1];

  const indexPath = path.join(pack, indexName);
  if (!fs.existsSync(indexPath)) { fail(pack, `${indexName} is missing`); continue; }

  const actual = hashFile(indexPath, algo);
  if (actual !== recorded) {
    fail(pack, `pack.toml index hash is stale - run "packwiz refresh"\n          recorded ${recorded}\n          actual   ${actual}`);
  } else {
    console.log(`  ok    pack.toml index hash matches ${indexName}`);
  }

  const indexText = fs.readFileSync(indexPath, 'utf8');
  const indexAlgo = (indexText.match(/hash-format\s*=\s*"(.*)"/) || [])[1] || algo;
  const entries = parseIndex(indexText);
  if (!entries.length) { fail(pack, 'index lists no files'); continue; }

  let missing = 0, mismatched = 0;
  for (const { file, hash } of entries) {
    const abs = path.join(pack, file);
    if (!fs.existsSync(abs)) { fail(pack, `${file} is in the index but not on disk`); missing++; continue; }
    if (hashFile(abs, indexAlgo) !== hash) {
      fail(pack, `${file} does not match its index hash - run "packwiz refresh"`);
      mismatched++;
    }
  }
  if (!missing && !mismatched) console.log(`  ok    all ${entries.length} indexed files present and matching`);

  const indexed = new Set(entries.map(e => e.file));
  const orphans = trackedOnDisk(pack).filter(f => !indexed.has(f));
  if (orphans.length) {
    for (const f of orphans) fail(pack, `${f} exists but is not in the index - run "packwiz refresh"`);
  } else {
    console.log('  ok    no untracked files in mods/resourcepacks/shaderpacks');
  }
}

console.log('');
if (problems) {
  console.error(`${problems} problem(s) found.`);
  process.exit(1);
}
console.log(`All ${PACKS.length} pack(s) verified.`);
