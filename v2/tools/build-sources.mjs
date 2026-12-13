// Genera sources/ (SRC-xxx.md + index.json) a partir de la lista verificada de motor-reglas (normas.json, normas.resueltas.json, fuentes-web.json).
// Se corre una vez; después la V2 no depende de motor-reglas. Uso: node tools/build-sources.mjs ../../motor-reglas
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const V2 = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MR = resolve(process.argv[2] ?? join(V2, '..', '..', 'motor-reglas'));
const leer = (f) => JSON.parse(readFileSync(join(MR, f), 'utf8'));
const normas = leer('normas.json');
const resueltas = leer('normas.resueltas.json');
const web = leer('fuentes-web.json');

const ORDEN = ['cgp', 'conciliacion', 'policia', 'comisarias', 'infancia', 'violencia_intrafamiliar', 'arrendamiento', 'consumidor', 'cptss', 'tutela', 'consultorios', 'jueces_paz', 'descongestion', 'cpp', 'codigo_penal', 'inspeccion_trabajo', 'municipios', 'codigo_civil', 'registro_civil', 'cst'];
const WEB = ['fiscalia_denuncia', 'sic_demandas', 'sic_facilita'];
const ARCHIVO = { descongestion: 'ley1395' };

const index = [];
let n = 0;
const id = () => `SRC-${String(++n).padStart(3, '0')}`;

for (const k of ORDEN) {
  const nm = normas[k];
  const res = resueltas[k];
  const f = nm.texto_archivo ? join(MR, nm.texto_archivo) : join(MR, 'datos', 'funcion-publica', 'textos', (ARCHIVO[k] ?? k) + '.txt');
  if (!res || res.no_encontrada || !existsSync(f)) { console.log(`omitida (sin texto oficial): ${k}`); continue; }
  const sourceId = id();
  const origen = res.fuente === 'secretariasenado.gov.co' ? 'Secretaría del Senado (secretariasenado.gov.co)' : 'Gestor Normativo de Función Pública, vía Croma';
  const consultado = String(res.as_of).slice(0, 10);
  const meta = { sourceId, key: k, type: 'norma', title: nm.cita, url: res.official_url, consultedAt: consultado, origin: origen, file: `${sourceId}.md` };
  writeFileSync(join(V2, 'sources', meta.file), `---\nsourceId: ${sourceId}\ntitle: ${nm.cita}\nurl: ${res.official_url}\nconsultedAt: ${consultado}\norigin: ${origen}\n---\n\n${readFileSync(f, 'utf8')}`);
  index.push(meta);
}
for (const k of WEB) {
  const w = web[k];
  const sourceId = id();
  const meta = { sourceId, key: k, type: 'pagina', title: `${w.entidad}: ${new URL(w.pagina).pathname}`, url: w.pagina, consultedAt: w.consultado, origin: w.entidad, file: `${sourceId}.md`, channels: w.canales };
  writeFileSync(join(V2, 'sources', meta.file), `---\nsourceId: ${sourceId}\ntitle: ${meta.title}\nurl: ${w.pagina}\nconsultedAt: ${w.consultado}\norigin: ${w.entidad}\n---\n\n${readFileSync(join(MR, w.archivo), 'utf8')}`);
  index.push(meta);
}
writeFileSync(join(V2, 'sources', 'index.json'), JSON.stringify({ generatedFrom: 'motor-reglas (lista de fuentes verificadas del equipo, 2026-12-12)', sources: index }, null, 2) + '\n');
console.log(`${index.length} fuentes en sources/`);
