"""RAG con embeddings multilingües (intfloat/multilingual-e5-small) sobre tabla_rutas.md.

Cada sección de la tabla se asigna a una ruta. Para un relato, la ruta es la de la sección más parecida.
La confianza de Jev sale de la similitud (softmax con temperatura) entre la mejor sección de cada ruta.
"""
import os
import re

import torch
from transformers import AutoModel, AutoTokenizer

from motor import REMITIR, TABLA, UMBRAL

MODELO = os.environ.get("MODELO_E5", os.path.join(os.path.dirname(__file__), "modelos", "multilingual-e5-small"))
TEMP = 0.02  # temperatura del softmax: similitudes e5 están muy juntas, hay que estirarlas

# Sección de tabla_rutas.md -> ruta. Las secciones 4 y 5 cubren varias rutas; se toma la principal.
SECCION_A_RUTA = {
    "1.": "alimentos_ordinario",
    "2.": "arriendo_restitucion",
    "3.": "violencia_intrafamiliar",
    "4.": "convivencia_inspector",
    "5.": "deuda_ejecutiva",
    "6.": "hurto_celular",
}
# Títulos extra que el relato puede tocar dentro de una sección: ruta alternativa
PALABRAS_ALTERNAS = {
    "convivencia_policia_en_sitio": ["policia", "patrulla", "cai", "riña", "pelea"],
    "deuda_declarativa": ["sin papel", "de palabra", "sin escrito", "sin contrato"],
    "deuda_entidad_vigilada": ["banco", "cooperativa", "fintech", "entidad financiera"],
}

_m = {}


def _cargar():
    if not _m:
        _m["tok"] = AutoTokenizer.from_pretrained(MODELO)
        _m["mod"] = AutoModel.from_pretrained(MODELO).eval()
    return _m["tok"], _m["mod"]


def embeber(textos, prefijo):
    """e5 pide prefijo 'query: ' o 'passage: ' y pooling medio normalizado."""
    tok, mod = _cargar()
    lote = tok([prefijo + t for t in textos], padding=True, truncation=True, max_length=512, return_tensors="pt")
    with torch.no_grad():
        salida = mod(**lote).last_hidden_state
    mascara = lote["attention_mask"].unsqueeze(-1)
    vec = (salida * mascara).sum(1) / mascara.sum(1)
    return torch.nn.functional.normalize(vec, dim=-1)


# Descripciones en lenguaje cotidiano, una o varias por ruta. Las escribió el equipo de desarrollo (no sale de la tabla).
# shortcut: descripciones escritas a mano, sin validar por consultorio; revisar antes de usar con personas.
DESCRIPCIONES = {
    "alimentos_ordinario": [
        "El papá o la mamá no paga la cuota de alimentos para los hijos.",
        "Ya no aportan para la comida, el colegio o el uniforme de los niños.",
    ],
    "violencia_intrafamiliar": [
        "Mi pareja o un familiar me pega, me insulta o me amenaza en la casa.",
        "Me controlan el celular, me prohíben salir o me humillan dentro de la familia.",
    ],
    "arriendo_restitucion": [
        "El arrendador me quiere sacar del apartamento o no me devuelve el depósito.",
        "No he pagado el arriendo y el dueño quiere recuperar la casa.",
    ],
    "convivencia_inspector": [
        "Los vecinos hacen ruido, ponen música alta o tienen perros que ladran.",
        "Un vecino molesta, bota basura o causa problemas de convivencia en el edificio.",
    ],
    "convivencia_policia_en_sitio": [
        "Hay una pelea o escándalo entre vecinos y la policía está en el lugar.",
    ],
    "deuda_ejecutiva": [
        "Alguien me debe dinero y firmó un pagaré o una letra de cambio.",
        "Tengo un documento firmado por el deudor y no me paga.",
    ],
    "deuda_declarativa": [
        "Le presté plata a alguien sin ningún papel ni contrato firmado.",
        "Me deben dinero de palabra, sin nada escrito.",
    ],
    "deuda_entidad_vigilada": [
        "Un banco o una cooperativa me cobra algo que no debo o no me devuelve el dinero.",
    ],
    "hurto_celular": [
        "Me robaron o me quitaron el celular en la calle o en el transporte.",
        "Perdí el celular o me lo hurtaron y quiero bloquearlo.",
    ],
}


def _trozos():
    """Devuelve [(ruta, texto)] con las descripciones cotidianas por ruta."""
    return [(r, t) for r, ts in DESCRIPCIONES.items() for t in ts]


def _trozos_tabla():
    """Versión anterior: trozos de tabla_rutas.md. Se conserva para comparar."""
    texto = open(TABLA, encoding="utf-8").read()
    salida = []
    for sec in re.split(r"\n(?=## )", texto)[1:]:
        m = re.match(r"## (\d\.)", sec)
        if m and m.group(1) in SECCION_A_RUTA:
            ruta = SECCION_A_RUTA[m.group(1)]
            # trozos finos: cada fila de tabla o viñeta con texto útil
            for linea in sec.split("\n"):
                limpia = re.sub(r"\s+", " ", linea.replace("|", " ")).strip()
                if len(limpia) >= 40 and not limpia.startswith("---"):
                    salida.append((ruta, limpia))
    return salida


_indice = {}


def _indice_listo():
    if not _indice:
        trozos = _trozos()
        _indice["rutas"] = [r for r, _ in trozos]
        _indice["vec"] = embeber([t for _, t in trozos], "passage: ")
    return _indice


def clasificar(relato):
    """Devuelve (ruta, confianza 0-100, similitudes por ruta). Ruta = REMITIR si la confianza no llega al umbral."""
    idx = _indice_listo()
    q = embeber([relato], "query: ")
    sim = (q @ idx["vec"].T)[0]
    por_ruta = {}
    for r, s in zip(idx["rutas"], sim.tolist()):
        por_ruta[r] = max(por_ruta.get(r, -1.0), s)
    # palabras que apuntan a una ruta alterna pesan como una similitud extra (regla simple, visible)
    low = relato.lower()
    for ruta, pals in PALABRAS_ALTERNAS.items():
        if any(p in low for p in pals):
            por_ruta[ruta] = max(por_ruta.get(ruta, -1.0), max(por_ruta.values()) + 0.01)
    rutas = list(por_ruta)
    vals = torch.tensor([por_ruta[r] for r in rutas]) / TEMP
    p = torch.softmax(vals, 0)
    i = int(p.argmax())
    conf = round(100 * float(p[i]))
    ruta = rutas[i] if conf >= UMBRAL else REMITIR
    return ruta, conf, {r: round(v, 3) for r, v in por_ruta.items()}
