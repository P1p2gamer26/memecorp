import { decide } from './decide.mjs';
import { decide2 } from './decide2.mjs';

export const engineFor = (L) => (Number.parseInt(L.ruleset.version, 10) >= 2 ? 2 : 1);

// Elige el motor según la versión mayor del ruleset, para que una decisión vieja se reproduzca con el motor con que se tomó.
// turn.asked: hechos ya preguntados (2.x). turn.questionsAsked: cuántas preguntas se hicieron (1.x).
export function decideWith(L, facts, turn = {}) {
  if (engineFor(L) === 2) return decide2(facts, L, { asked: turn.asked ?? [] });
  return decide(facts, L, { questionsAsked: turn.questionsAsked ?? turn.asked?.length ?? 0 });
}
