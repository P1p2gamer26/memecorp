import { randomUUID } from 'node:crypto';
import { appendFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '../db/pool.mjs';
import { append, getEntry } from '../audit/log.mjs';
import { encrypt, decrypt, caseCode } from './crypto.mjs';
import { loadRuleset, validateRuleset, FACTS } from '../rules/validate.mjs';
import { verifyQuote, getSource, sourceIndex } from '../rules/sources.mjs';
import { hashOf } from '../engine/canonical.mjs';
import { decideWith } from '../engine/index.mjs';
import { anonymize, cleanRelato } from '../engine/sanitize.mjs';
import { compare } from '../bench/core.mjs';

const BENCH_FILE = join(dirname(fileURLToPath(import.meta.url)), '..', 'bench', 'from_review.jsonl');
export const CHANNELS = ['llamada', 'whatsapp', 'correo', 'presencial'];
export const CAUSES = ['EXTRACTION_ERROR', 'MISSING_QUESTION', 'COVERAGE_GAP', 'OUT_OF_SCOPE'];
const RELATO_TTL_HOURS = Number(process.env.RELATO_TTL_HOURS || 72);

export class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const fail = (status, msg) => { throw new HttpError(status, msg); };

const cite = (list = []) => list.map((b) => { const s = getSource(b.sourceId); return { ...b, sourceTitle: s?.title, url: s?.url, consultedAt: s?.consultedAt }; });

// ——— Lado de la persona ———

export async function createCase({ decisionId, channel, contact, consentRelato, relato }) {
  const d = typeof decisionId === 'string' && /^[0-9a-f-]{36}$/.test(decisionId) ? await getEntry(decisionId) : null;
  if (!d || d.type !== 'ENGINE_DECISION') fail(404, 'No encontramos esa orientación.');
  if (d.payload.outcome !== 'HUMAN_REVIEW' && !d.payload.urgent) fail(400, 'Esta orientación no necesita revisión de una persona.');
  if (!CHANNELS.includes(channel)) fail(400, 'Elige cómo quieres que te contactemos.');
  if (channel !== 'presencial' && (typeof contact !== 'string' || contact.trim().length < 5 || contact.length > 120)) fail(400, 'Escribe un dato de contacto válido.');
  const db = pool();
  const existing = await db.query('SELECT code FROM cases WHERE decision_id = $1', [decisionId]);
  if (existing.rowCount) return publicCase(existing.rows[0].code);
  const L = loadRuleset(d.payload.rulesetVersion);
  const cfg = L.ruleset.config;
  let relatoEnc = null;
  if (consentRelato === true) {
    const c = cleanRelato(relato);
    if (c.ok) relatoEnc = encrypt(c.text);
  }
  let code;
  for (let i = 0; i < 5 && !code; i++) {
    const tryCode = caseCode();
    const r = await db.query(
      `INSERT INTO cases (code, decision_id, state, reason, urgent, eta_hours, channel, consent_relato, relato_enc, relato_expires_at)
       VALUES ($1, $2, 'PENDING_REVIEW', $3, $4, $5, $6, $7, $8, CASE WHEN $8::bytea IS NULL THEN NULL ELSE now() + make_interval(hours => $9::int) END) ON CONFLICT (code) DO NOTHING`,
      [tryCode, decisionId, d.payload.reviewReason ?? 'PARALLEL_REVIEW', Boolean(d.payload.urgent), cfg.reviewEtaHours, channel, Boolean(relatoEnc), relatoEnc, RELATO_TTL_HOURS]);
    if (r.rowCount) code = tryCode;
  }
  if (!code) fail(500, 'No pudimos crear el caso. Intenta de nuevo.');
  if (channel !== 'presencial') await db.query('INSERT INTO contacts (case_code, contact_enc) VALUES ($1, $2)', [code, encrypt(contact.trim())]);
  return publicCase(code);
}

export async function publicCase(code) {
  if (typeof code !== 'string' || !/^PTA-[A-Z0-9]{4}-[A-Z0-9]{2}$/.test(code)) fail(404, 'No encontramos ese código.');
  const r = await pool().query('SELECT code, state, urgent, eta_hours, channel, resolution, created_at FROM cases WHERE code = $1', [code]);
  if (!r.rowCount) fail(404, 'No encontramos ese código.');
  const c = r.rows[0];
  const cfg = loadRuleset().ruleset.config;
  return { code: c.code, state: c.state, urgent: c.urgent, etaHours: c.eta_hours, channel: c.channel, createdAt: c.created_at, resolution: c.resolution, inPerson: { text: cfg.inPerson.text, legalBasis: cite(cfg.inPerson.legalBasis) } };
}

// ——— Lado del revisor (sin login en el MVP: perfil sintético; todo acceso queda en access_log) ———

export async function reviewers() {
  return (await pool().query('SELECT id, name, role FROM reviewers ORDER BY id')).rows;
}

export async function reviewer(id) {
  if (typeof id !== 'string' || !/^[a-z0-9-]{3,40}$/.test(id)) fail(401, 'Elige un perfil de revisión.');
  const r = await pool().query('SELECT id, name, role FROM reviewers WHERE id = $1', [id]);
  if (!r.rowCount) fail(401, 'Perfil de revisión desconocido.');
  return r.rows[0];
}

const logAccess = (reviewerId, caseCodeValue, action) => pool().query('INSERT INTO access_log (reviewer_id, case_code, action) VALUES ($1, $2, $3)', [reviewerId, caseCodeValue, action]);

export async function queue(rev) {
  await logAccess(rev.id, null, 'view_queue');
  const r = await pool().query(`SELECT code, state, reason, urgent, eta_hours, channel, consent_relato, assigned_to, created_at FROM cases
    WHERE state IN ('PENDING_REVIEW', 'IN_REVIEW') ORDER BY urgent DESC, created_at`);
  const closed = await pool().query(`SELECT code, state, reason, uncertainty_cause, updated_at FROM cases WHERE state IN ('RESOLVED', 'REFERRED') ORDER BY updated_at DESC LIMIT 10`);
  return { open: r.rows, closed: closed.rows };
}

// Opciones que el revisor puede elegir: autoridades de reglas aprobadas con sus citas ya validadas, o remitir a atención presencial.
export function catalog(L = loadRuleset()) {
  const rs = L.ruleset;
  const opts = [];
  for (const r of rs.rules.filter((x) => x.status === 'approved' && x.authority.type !== 'human_review')) {
    if (r.authority.type === 'fixed') opts.push({ optionId: r.id, ruleId: r.id, authority: r.authority.name, explanation: r.explanation ?? r.steps[0]?.text, legalBasis: r.legalBasis });
    else rs.amountTiers[r.authority.area].forEach((t, i) => opts.push({ optionId: `${r.id}:${i}`, ruleId: r.id, authority: t.name, explanation: r.explanation ?? r.steps[0]?.text, legalBasis: [...r.legalBasis, ...t.legalBasis] }));
  }
  opts.push({ optionId: 'REFER', ruleId: null, authority: 'Atención presencial', explanation: rs.config.referral.text, legalBasis: [...rs.config.referral.legalBasis, ...rs.config.inPerson.legalBasis] });
  return opts.map((o) => ({ ...o, legalBasis: cite(o.legalBasis.filter((b) => verifyQuote(b).ok)) }));
}

async function caseRow(code) {
  const r = await pool().query('SELECT * FROM cases WHERE code = $1', [code]);
  if (!r.rowCount) fail(404, 'Caso no encontrado.');
  return r.rows[0];
}

export async function caseDetail(code, rev) {
  const c = await caseRow(code);
  const d = await getEntry(c.decision_id);
  const L = loadRuleset(d.payload.rulesetVersion);
  const out = decideWith(L, d.payload.facts, { asked: d.payload.asked ?? [], questionsAsked: d.payload.questionsAsked });
  let relato = null;
  if (c.relato_enc && c.consent_relato) { relato = decrypt(c.relato_enc); await logAccess(rev.id, code, 'view_relato'); }
  else await logAccess(rev.id, code, 'view_case');
  return {
    code: c.code, state: c.state, reason: c.reason, urgent: c.urgent, etaHours: c.eta_hours, channel: c.channel, assignedTo: c.assigned_to,
    consentRelato: c.consent_relato, relato, relatoExpiresAt: c.relato_expires_at, resolution: c.resolution, uncertaintyCause: c.uncertainty_cause,
    decision: { id: d.id, hash: d.hash, model: d.payload.model, promptVersion: d.payload.promptVersion, extractorFallback: d.payload.extractorFallback, rulesetVersion: d.payload.rulesetVersion, outcome: d.payload.outcome, ruleId: d.payload.ruleId },
    facts: d.payload.facts, lowConfidence: out.lowConfidence, candidates: out.candidates, trace: out.trace, missing: out.missing ?? [],
    catalog: catalog(L), causes: CAUSES,
    drafts: (await pool().query('SELECT id, status, proposed_by, decided_by, rule, validations, created_at FROM rule_drafts WHERE case_code = $1 ORDER BY created_at', [code])).rows,
  };
}

export async function take(code, rev) {
  const r = await pool().query(`UPDATE cases SET state = 'IN_REVIEW', assigned_to = $2, updated_at = now() WHERE code = $1 AND state IN ('PENDING_REVIEW', 'IN_REVIEW') RETURNING state`, [code, rev.id]);
  if (!r.rowCount) fail(409, 'El caso ya está cerrado.');
  await logAccess(rev.id, code, 'take');
  return { state: 'IN_REVIEW', assignedTo: rev.id };
}

export async function resolve(code, rev, { optionId, cause, note }) {
  const c = await caseRow(code);
  if (!['PENDING_REVIEW', 'IN_REVIEW'].includes(c.state)) fail(409, 'El caso ya está cerrado.');
  if (!CAUSES.includes(cause)) fail(400, 'Clasifica la causa de la duda.');
  const d = await getEntry(c.decision_id);
  const L = loadRuleset(d.payload.rulesetVersion);
  const opt = catalog(L).find((o) => o.optionId === optionId);
  if (!opt) fail(400, 'Elige una autoridad del catálogo o remite a atención presencial.');
  if (!opt.legalBasis.length) fail(400, 'Esa opción no tiene una cita verificada.');
  const cleanNote = typeof note === 'string' ? anonymize(note.replace(/[<>]/g, '')).slice(0, 300).trim() : '';
  const referred = opt.optionId === 'REFER';
  const legalBasis = opt.legalBasis.map(({ sourceId, norm, article, articleLabel, quote }) => ({ sourceId, norm, article, articleLabel, quote }));
  const entry = await append('HUMAN_REVIEW', {
    caseCode: code, reviewerId: rev.id, reviewerRole: rev.role, reviewReason: c.reason, uncertaintyCause: cause,
    action: referred ? 'REFERRED' : 'AUTHORITY', ruleId: opt.ruleId, authority: opt.authority, legalBasis, rulesetVersion: L.ruleset.version, rulesetHash: L.hash,
  }, c.decision_id);
  const resolution = { type: referred ? 'referred' : 'authority', authority: opt.authority, explanation: opt.explanation, legalBasis: opt.legalBasis, note: cleanNote || null, reviewDecisionId: entry.id, resolvedAt: entry.createdAt };
  const state = referred ? 'REFERRED' : 'RESOLVED';
  await pool().query(`UPDATE cases SET state = $2, resolution = $3, uncertainty_cause = $4, assigned_to = $5, relato_enc = NULL, relato_expires_at = NULL, updated_at = now() WHERE code = $1`, [code, state, resolution, cause, rev.id]);
  await pool().query('DELETE FROM contacts WHERE case_code = $1', [code]);
  await logAccess(rev.id, code, `resolve:${state}`);
  const testCase = { id: `REV-${code.slice(4)}`, split: 'from-review', origin: 'revision-humana', cause, facts: d.payload.facts, questionsAsked: d.payload.questionsAsked, asked: d.payload.asked ?? [], expected: referred ? { outcome: 'HUMAN_REVIEW' } : { outcome: 'ANSWER', ruleId: opt.ruleId } };
  await pool().query('INSERT INTO bench_from_review (case_code, test_case) VALUES ($1, $2)', [code, testCase]);
  try { appendFileSync(BENCH_FILE, JSON.stringify(testCase) + '\n'); } catch { }
  return { state, resolution, reviewDecisionId: entry.id, testCase };
}

// ——— Proponer regla (solo con causa COVERAGE_GAP) ———

const RULE_ID = /^[A-Z][A-Z0-9_]{2,39}$/;
const cleanText = (s, max) => (typeof s === 'string' ? s.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max) : '');

function parseWhen(when) {
  if (!when || typeof when !== 'object' || Array.isArray(when)) fail(400, 'Las condiciones deben ser un objeto hecho → valor.');
  const out = {};
  for (const [k, v] of Object.entries(when)) {
    if (!FACTS.includes(k)) fail(400, `Hecho desconocido: ${k}`);
    if (['string', 'number', 'boolean'].includes(typeof v) && String(v).length <= 40) out[k] = v;
    else fail(400, `Valor inválido para ${k}`);
  }
  if (!Object.keys(out).length) fail(400, 'La regla necesita al menos una condición.');
  return out;
}

function parseBasis(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 6).map((b) => {
    const s = getSource(b?.sourceId);
    if (!s) fail(400, `sourceId fuera de la lista verificada: ${String(b?.sourceId).slice(0, 20)}`);
    const article = s.type === 'norma' ? cleanText(String(b.article ?? ''), 12) : null;
    return { sourceId: s.sourceId, norm: s.title, article, articleLabel: article ? `art. ${article}` : null, quote: cleanText(b.quote, 600) };
  });
}

export async function propose(code, rev, input) {
  const c = await caseRow(code);
  if (c.uncertainty_cause !== 'COVERAGE_GAP') fail(409, 'Solo se propone una regla cuando la causa es COVERAGE_GAP.');
  const d = await getEntry(c.decision_id);
  const base = loadRuleset();
  const rs = base.ruleset;
  const id = cleanText(input?.id, 40).toUpperCase();
  if (!RULE_ID.test(id)) fail(400, 'El id de la regla debe ir en MAYÚSCULAS_CON_GUIONES (3 a 40).');
  const priority = Number(input?.priority);
  if (!Number.isFinite(priority) || priority <= 0 || priority >= 98) fail(400, 'La prioridad debe estar entre 0 y 98 (las reglas de violencia van primero).');
  const when = parseWhen(input?.when);
  const legalBasis = parseBasis(input?.legalBasis);
  const authorityName = cleanText(input?.authority, 100);
  const explanation = cleanText(input?.explanation, 400);
  const stepText = cleanText(input?.step, 300);
  const gap = cleanText(input?.gap, 200);

  const quoteChecks = legalBasis.map((b) => ({ sourceId: b.sourceId, article: b.article, ...verifyQuote(b) }));
  const sourceGap = !legalBasis.length;
  const rule = sourceGap
    ? { id, status: 'source_gap', priority, when, gap: gap || 'Sin fuente en la lista verificada', explanation }
    : Number.parseInt(rs.version, 10) >= 2
      ? { id, status: 'approved', priority, when, refines: [], authority: { type: 'fixed', name: authorityName }, legalBasis, steps: [{ text: stepText || explanation || `Acude a: ${authorityName}.`, legalBasis, channels: [] }], confidence: 0.8, urgent: false, parallelReview: false, withLawyer: false }
      : { id, status: 'approved', priority, when, refines: [], authority: { type: 'fixed', name: authorityName }, explanation, legalBasis, steps: [{ text: stepText || `Acude a: ${authorityName}.`, legalBasis, channels: [] }] };
  if (!sourceGap && (!authorityName || !explanation)) fail(400, 'Escribe la autoridad y la explicación.');

  const [maj, min, pat] = rs.version.split('.').map(Number);
  const cand = structuredClone(rs);
  cand.version = `${maj}.${min}.${pat + 1}`;
  cand.rules.push(rule);
  const schemaErrors = validateRuleset(cand);
  const overlap = rs.rules.filter((r) => r.status === 'approved' && (r.priority === priority || JSON.stringify(r.when) === JSON.stringify(when) || r.id === id)).map((r) => ({ ruleId: r.id, why: r.id === id ? 'mismo id' : r.priority === priority ? 'misma prioridad' : 'mismas condiciones' }));
  const candL = { ruleset: cand, hash: hashOf(cand) };
  let bench = null, origin = null;
  if (!schemaErrors.length) {
    bench = compare(base, candL);
    const noMore = { asked: Object.keys(rs.questions), questionsAsked: 1 };
    const before = decideWith(base, d.payload.facts, noMore);
    const after = decideWith(candL, d.payload.facts, noMore);
    origin = { before: `${before.outcome} ${before.ruleId ?? ''}`.trim(), after: `${after.outcome} ${after.ruleId ?? ''}`.trim(), coveredByDraft: after.ruleId === id };
  }
  const validations = {
    schema: { ok: !schemaErrors.length, errors: schemaErrors.slice(0, 10) },
    quotes: { ok: !sourceGap && quoteChecks.every((q) => q.ok), checks: quoteChecks, sourceGap },
    overlap: { ok: !overlap.length, with: overlap },
    bench: bench ? { ok: !bench.regressions.length, ...bench } : { ok: false, skipped: 'el esquema no pasa' },
    originCase: origin,
  };
  validations.allOk = validations.schema.ok && validations.quotes.ok && validations.overlap.ok && validations.bench.ok;
  const draftId = randomUUID();
  await pool().query('INSERT INTO rule_drafts (id, case_code, proposed_by, rule, validations, status) VALUES ($1, $2, $3, $4, $5, $6)', [draftId, code, rev.id, { ...rule, status: sourceGap ? 'source_gap' : 'draft' }, validations, 'draft']);
  await append('RULE_PROPOSAL', { draftId, caseCode: code, proposedBy: rev.id, ruleId: id, rulesetVersion: rs.version, ruleHash: hashOf(rule), validationsOk: validations.allOk, sourceGap }, d.id);
  await logAccess(rev.id, code, 'propose_rule');
  return { draftId, rule: { ...rule, status: sourceGap ? 'source_gap' : 'draft' }, validations };
}

export async function drafts() {
  return (await pool().query('SELECT id, case_code, status, proposed_by, decided_by, decided_at, rule, validations, created_at FROM rule_drafts ORDER BY created_at DESC LIMIT 50')).rows;
}

export async function decideDraft(draftId, rev, approve) {
  if (rev.role !== 'lawyer') fail(403, 'Solo un perfil con rol de abogado puede aprobar o rechazar.');
  const r = await pool().query('SELECT * FROM rule_drafts WHERE id = $1', [draftId]);
  if (!r.rowCount) fail(404, 'Borrador no encontrado.');
  const dr = r.rows[0];
  if (dr.status !== 'draft') fail(409, 'Ese borrador ya fue decidido.');
  if (dr.proposed_by === rev.id) fail(403, 'Quien propone una regla no puede aprobarla.');
  if (approve && !dr.validations.allOk) fail(409, 'No se puede aprobar: hay validaciones que no pasan.');
  const status = approve ? 'approved' : 'rejected';
  await pool().query('UPDATE rule_drafts SET status = $2, decided_by = $3, decided_at = now() WHERE id = $1', [draftId, status, rev.id]);
  await append('RULE_APPROVAL', { draftId, ruleId: dr.rule.id, decision: status, decidedBy: rev.id, proposedBy: dr.proposed_by, ruleHash: hashOf(dr.rule) });
  await logAccess(rev.id, dr.case_code, `draft:${status}`);
  return { draftId, status, note: approve ? 'Aprobada para la siguiente versión del ruleset. Entra en producción solo cuando se congela una versión nueva (tools/freeze.mjs), que vuelve a validar todo.' : 'Rechazada.' };
}

export const sourcesForPicker = () => sourceIndex().map((s) => ({ sourceId: s.sourceId, title: s.title, type: s.type, url: s.url }));

export async function purgeExpired() {
  const r = await pool().query(`UPDATE cases SET relato_enc = NULL, relato_expires_at = NULL, updated_at = now() WHERE relato_expires_at IS NOT NULL AND relato_expires_at < now()`);
  return r.rowCount;
}
