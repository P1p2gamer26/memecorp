// Único punto de contacto con el back. El navegador no decide nada: solo muestra lo que responde el motor.
const TIMEOUT_MS = 30000;

export async function api(method, path, body, revisor) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(path, {
      method, signal: ctrl.signal,
      headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(revisor ? { 'x-revisor': revisor } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { error: j.error || 'No pudimos conectarnos. Intenta de nuevo.', status: r.status };
    return j;
  } catch {
    return { error: 'No pudimos conectarnos. Intenta de nuevo.', status: 0 };
  } finally { clearTimeout(t); }
}
