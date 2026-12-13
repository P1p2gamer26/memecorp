// Registra una versión del ruleset en el changelog con su hash. Una versión ya registrada no se puede volver a registrar.
// Uso: node tools/freeze.mjs <version> --by <quién aprueba> --proposed <quién propone> --summary "<qué cambia>" [--replace-unreleased]
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readRuleset, validateRuleset } from '../rules/validate.mjs';
import { hashOf } from '../engine/canonical.mjs';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'rules');
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const version = process.argv[2];
const rs = readRuleset(version);
const errors = validateRuleset(rs);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
const by = arg('--by'), proposed = arg('--proposed');
if (!by || !proposed) throw new Error('faltan --by y --proposed');
if (by === proposed) throw new Error('quien propone una versión no puede aprobarla');
const f = join(DIR, 'changelog.json');
const cl = JSON.parse(readFileSync(f, 'utf8'));
const prev = cl.entries.findIndex((e) => e.version === version);
if (prev >= 0 && !(process.argv.includes('--replace-unreleased') && cl.entries[prev].released === false)) throw new Error(`${version} ya está registrada: crea una versión nueva`);
const entry = { version, date: rs.createdAt, hash: hashOf(rs), proposedBy: proposed, approvedBy: by, summary: arg('--summary') ?? '', released: !process.argv.includes('--unreleased') };
if (prev >= 0) cl.entries[prev] = entry; else cl.entries.push(entry);
cl.current = version;
writeFileSync(f, JSON.stringify(cl, null, 2) + '\n');
console.log(`${version} registrada, hash ${entry.hash.slice(0, 16)}…`);
