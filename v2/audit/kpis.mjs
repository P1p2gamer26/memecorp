// KPIs del panel de confianza. Solo agregados: nada de relatos, contactos, códigos de caso ni ids de decisión.
// Cada cifra sale de algo que se puede comprobar: la cadena de hashes, el replay, el banco de pruebas o el ruleset cargado.
import { readFile, readdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '../db/pool.mjs';
import { verifyChain } from './log.mjs';
import { replay } from './replay.mjs';
import { changelog } from '../rules/validate.mjs';
import { sourceIndex } from '../rules/sources.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MIN_PUBLIC = 5; // conteos menores se publican como «<5»
const SAMPLE = 25;    // decisiones recientes que se reproducen con el replay
const TTL_MS = 30_000;

const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
const avg = (xs) => (xs.length ? Math.round((xs.reduce((s, x) => s + x, 0) / xs.length) * 10) / 10 : null);
const cnt = (n) => (n > 0 && n < MIN_PUBLIC ? `<${MIN_PUBLIC}` : n);
const countMap = (rows, k = 'k', v = 'n') => Object.fromEntries(rows.map((r) => [r[k] ?? 'sin dato', cnt(Number(r[v]))]));
const num = (v) => Number(v ?? 0);

let cache = { at: 0, value: null, pending: null };

// Banco de pruebas: la última medición de cada modo para la versión de reglas vigente, y el historial por versión.
async function bench(current) {
  const dir = join(ROOT, 'bench', 'results');
  const out = [];
  for (const f of (await readdir(dir).catch(() => [])).filter((x) => x.endsWith('.json')).sort()) {
    try {
      const { metrics } = JSON.parse(await readFile(join(dir, f), 'utf8'));
      out.push({ file: f, ...metrics });
    } catch { /* un resultado dañado no tumba el panel */ }
  }
  return {
    current: out.filter((m) => m.rulesetVersion === current),
    history: out.map((m) => ({ version: m.rulesetVersion, mode: m.mode, extractor: m.extractor, cases: m.cases, accuracy: m.accuracy, inventedNorms: m.inventedNorms })),
  };
}

function rulesetFacts(L) {
  const rules = L.ruleset.rules.filter((r) => r.status !== 'retired');
  const cites = (r) => (r.legalBasis?.length ?? 0) + (r.steps ?? []).reduce((s, p) => s + (p.legalBasis?.length ?? 0), 0);
  const active = rules.filter((r) => r.status === 'approved');
  return {
    version: L.ruleset.version, hash: L.hash, approvedBy: L.entry.approvedBy,
    activeRules: active.length,
    sourceGapRules: rules.filter((r) => r.status === 'source_gap').length,
    citations: active.reduce((s, r) => s + cites(r), 0),
    // loadRuleset() falla si una cita no aparece literal en su fuente: si llegamos aquí, todas pasaron.
    citationsVerified: true,
    sources: sourceIndex().length,
    versions: changelog().entries.map((e) => ({ version: e.version, date: e.date, hash: e.hash.slice(0, 12), proposedBy: e.proposedBy, approvedBy: e.approvedBy, released: e.released, summary: e.summary })),
  };
}

async function compute(L) {
  const q = (sql, args) => pool().query(sql, args).then((r) => r.rows);
  const generatedAt = new Date().toISOString();
  const [bn, chain] = await Promise.all([bench(L.ruleset.version), verifyChain().catch(() => ({ ok: false, why: 'sin base de datos' }))]);
  const base = { generatedAt, ruleset: rulesetFacts(L), bench: bn, chain: { ok: chain.ok, length: chain.length ?? 0, head: chain.head ? `${chain.head.slice(0, 16)}…` : null, why: chain.why ?? null } };

  let db;
  try {
    const [byType, finals, reasons, qs, withCites, fallback, injection, models, topRules, urgent, rulesetVer, cases, causes, access, drafts, benchRev, expired, recent] = await Promise.all([
      q(`SELECT type AS k, count(*) AS n FROM decision_log GROUP BY type`),
      q(`SELECT payload->>'outcome' AS k, count(*) AS n FROM decision_log WHERE type = 'ENGINE_DECISION' AND payload->>'outcome' <> 'ASK' GROUP BY 1`),
      q(`SELECT payload->>'reviewReason' AS k, count(*) AS n FROM decision_log WHERE type = 'ENGINE_DECISION' AND payload->>'outcome' = 'HUMAN_REVIEW' GROUP BY 1`),
      q(`SELECT (payload->>'questionsAsked')::int AS q FROM decision_log WHERE type = 'ENGINE_DECISION' AND payload->>'outcome' <> 'ASK'`),
      q(`SELECT count(*) AS n FROM decision_log WHERE type = 'ENGINE_DECISION' AND payload->>'outcome' = 'ANSWER' AND jsonb_array_length(COALESCE(payload->'sources', '[]'::jsonb)) > 0`),
      q(`SELECT count(*) AS n FROM decision_log WHERE type = 'ENGINE_DECISION' AND payload->>'outcome' <> 'ASK' AND (payload->>'extractorFallback')::boolean`),
      q(`SELECT count(*) AS n FROM decision_log WHERE type = 'ENGINE_DECISION' AND (payload->>'injectionSuspected')::boolean`),
      q(`SELECT payload->>'model' AS k, count(*) AS n FROM decision_log WHERE type = 'ENGINE_DECISION' AND payload->>'outcome' <> 'ASK' GROUP BY 1`),
      q(`SELECT payload->>'ruleId' AS k, count(*) AS n FROM decision_log WHERE type = 'ENGINE_DECISION' AND payload->>'outcome' = 'ANSWER' GROUP BY 1 ORDER BY 2 DESC LIMIT 8`),
      q(`SELECT count(*) AS n FROM decision_log WHERE type = 'ENGINE_DECISION' AND payload->>'outcome' <> 'ASK' AND (payload->>'urgent')::boolean`),
      q(`SELECT payload->>'rulesetVersion' AS k, count(*) AS n FROM decision_log WHERE type = 'ENGINE_DECISION' AND payload->>'outcome' <> 'ASK' GROUP BY 1`),
      q(`SELECT state AS k, count(*) AS n, count(*) FILTER (WHERE urgent) AS urgent,
                avg(EXTRACT(EPOCH FROM (updated_at - created_at)) / 3600) FILTER (WHERE state IN ('RESOLVED','REFERRED')) AS avg_h,
                count(*) FILTER (WHERE state IN ('RESOLVED','REFERRED') AND updated_at - created_at <= make_interval(hours => eta_hours)) AS within_eta
           FROM cases GROUP BY state`),
      q(`SELECT uncertainty_cause AS k, count(*) AS n FROM cases WHERE uncertainty_cause IS NOT NULL GROUP BY 1`),
      q(`SELECT action AS k, count(*) AS n FROM access_log GROUP BY 1`),
      q(`SELECT status AS k, count(*) AS n FROM rule_drafts GROUP BY 1`),
      q(`SELECT count(*) AS n FROM bench_from_review`),
      q(`SELECT count(*) AS n FROM cases WHERE relato_enc IS NOT NULL AND relato_expires_at < now()`),
      q(`SELECT payload FROM decision_log WHERE type = 'ENGINE_DECISION' ORDER BY seq DESC LIMIT $1`, [SAMPLE]),
    ]);

    const outcome = Object.fromEntries(finals.map((r) => [r.k, num(r.n)]));
    const nFinal = Object.values(outcome).reduce((s, x) => s + x, 0);
    const nAnswer = outcome.ANSWER ?? 0;
    const nReview = outcome.HUMAN_REVIEW ?? 0;
    const qvals = qs.map((r) => num(r.q));
    const replays = recent.map((r) => replay(r.payload).ok);
    const caseRows = Object.fromEntries(cases.map((r) => [r.k, r]));
    const closed = ['RESOLVED', 'REFERRED'].map((s) => caseRows[s]).filter(Boolean);
    const nClosed = closed.reduce((s, r) => s + num(r.n), 0);
    const nWithin = closed.reduce((s, r) => s + num(r.within_eta), 0);
    const closedHours = closed.flatMap((r) => (r.avg_h == null ? [] : [{ n: num(r.n), h: Number(r.avg_h) }]));
    const nCases = cases.reduce((s, r) => s + num(r.n), 0);

    db = {
      available: true,
      decisions: {
        entries: countMap(byType),
        final: cnt(nFinal), lowVolume: nFinal < 20,
        answered: cnt(nAnswer), referredToHuman: cnt(nReview),
        pctAnswered: pct(nAnswer, nFinal), pctReferred: pct(nReview, nFinal),
        pctAnswersWithCitation: pct(num(withCites[0]?.n), nAnswer),
        byReviewReason: countMap(reasons),
        avgQuestions: avg(qvals), pctNoQuestions: pct(qvals.filter((x) => x === 0).length, qvals.length), maxQuestions: qvals.length ? Math.max(...qvals) : null,
        pctUrgent: pct(num(urgent[0]?.n), nFinal),
        pctKeywordFallback: pct(num(fallback[0]?.n), nFinal),
        injectionAttempts: cnt(num(injection[0]?.n)),
        byModel: countMap(models), byRulesetVersion: countMap(rulesetVer),
        topRules: countMap(topRules),
      },
      replay: { sample: replays.length, reproducible: replays.filter(Boolean).length, pct: pct(replays.filter(Boolean).length, replays.length) },
      humanReview: {
        cases: cnt(nCases),
        byState: Object.fromEntries(cases.map((r) => [r.k, cnt(num(r.n))])),
        urgentCases: cnt(cases.reduce((s, r) => s + num(r.urgent), 0)),
        causes: countMap(causes),
        avgHoursToClose: closedHours.length ? avg([closedHours.reduce((s, x) => s + x.h * x.n, 0) / closedHours.reduce((s, x) => s + x.n, 0)]) : null,
        pctWithinEta: pct(nWithin, nClosed),
      },
      improvement: { drafts: countMap(drafts), benchCasesFromReview: cnt(num(benchRev[0]?.n)) },
      privacy: { expiredNarrativesStillStored: num(expired[0]?.n), reviewerAccessByAction: countMap(access) },
    };
  } catch (err) {
    db = { available: false, why: 'La base de datos no responde: se muestran solo las cifras del banco de pruebas y de las reglas.' };
    console.error('panel: sin base de datos');
  }
  return { ...base, db };
}

export function computeKpis(L) {
  const now = Date.now();
  if (cache.value && now - cache.at < TTL_MS) return Promise.resolve(cache.value);
  if (cache.pending) return cache.pending;
  cache.pending = compute(L).then((v) => { cache = { at: Date.now(), value: v, pending: null }; return v; }).finally(() => { cache.pending = null; });
  return cache.pending;
}
