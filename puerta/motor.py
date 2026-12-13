"""¿A qué puerta toco? · motor de orientación.

Flujo: regla de riesgo (123) -> RAG sobre tabla_rutas.md -> Agente 1 (LLM) -> compuerta Jev.
Solo usa la biblioteca estándar de Python (y torch/transformers para el modelo local).
"""
import json
import os
import re
import unicodedata
import urllib.request

UMBRAL = 70  # % de confianza mínimo para responder (plan: 70 %, ajustable)
REMITIR = "remitir_persona"
URL_HF = os.environ.get("HF_URL", "https://router.huggingface.co/v1/chat/completions")
MODELO_HF = os.environ.get("HF_MODEL", "Qwen/Qwen3-30B-A3B-Instruct-2507")
TABLA = os.path.join(os.path.dirname(__file__), "tabla_rutas.md")  # índice RAG: fuente validada

# Ruta -> (autoridad, norma). Sale de tabla_rutas.md; el LLM solo puede elegir una de estas claves.
RUTAS = {
    "alimentos_ordinario": ("Comisaría o Defensoría de Familia", "Ley 1098 de 2006, art. 111, núm. 2"),
    "violencia_intrafamiliar": ("Comisaría de Familia del municipio", "Ley 294 de 1996, art. 11; Ley 2126 de 2021, art. 5"),
    "arriendo_restitucion": ("Juez para la restitución del inmueble", "Código General del Proceso, art. 384; Ley 820 de 2003, art. 22"),
    "convivencia_inspector": ("Inspector de Policía", "Ley 1801 de 2016, art. 206"),
    "convivencia_policia_en_sitio": ("Policía en el sitio (proceso verbal inmediato)", "Ley 1801 de 2016, art. 222"),
    "deuda_ejecutiva": ("Juez civil (proceso ejecutivo)", "Código General del Proceso, art. 422"),
    "deuda_declarativa": ("Centro de conciliación (requisito previo)", "Ley 2220 de 2022, arts. 67 y 68"),
    "deuda_entidad_vigilada": ("Superintendencia Financiera (queja)", "Superintendencia Financiera, competencia de quejas"),
    "hurto_celular": ("Policía Nacional o Fiscalía; bloqueo del IMEI con el operador", "Resolución CRC 3128 de 2011, arts. 3.22 y 10"),
}
OPCIONES = list(RUTAS) + [REMITIR]  # la última opción siempre es remitir a una persona
LETRAS = "ABCDEFGHIJ"[:len(OPCIONES)]

# Frases que piden el 123 antes que cualquier orientación.
# shortcut: lista de palabras clave, no un clasificador; falsos positivos son seguros, falsos negativos no. Cuando haya datos reales, revisar.
PALABRAS_123 = [
    "matar", "pegando", "pego", "pegar", "golpe", "empuj", "tumb", "pelea", "herid", "sangr",
    "cuchill", "arma", "me duele", "me amenaz", "encerrad", "ahorita", "suicid", "quitarme la vida",
    "no quiero seguir", "no quiero vivir",
]

SISTEMA = "Eres un orientador para personas en Colombia. Usa SOLO el contexto validado. No calcules plazos ni des consejo jurídico."


def _sin_tildes(texto):
    return "".join(c for c in unicodedata.normalize("NFD", texto.lower()) if unicodedata.category(c) != "Mn")


def hay_riesgo(relato):
    t = _sin_tildes(relato)
    return any(p in t for p in PALABRAS_123)


SINONIMOS = {  # lenguaje cotidiano -> palabra que usa tabla_rutas.md
    "casero": "arriendo", "arrendador": "arriendo", "apartamento": "arriendo", "vivienda": "arriendo",
    "cobrador": "deuda", "prestamo": "deuda", "vecino": "vecinos", "ruido": "convivencia",
    "robaron": "hurto", "quitaron": "hurto", "celular": "celular",
}


def _raices(texto):
    """Raíces de 6 letras: 'arriendo' y 'arrendar' no coinciden, pero 'arriend' sí; ver SINONIMOS para el resto."""
    palabras = re.findall(r"[a-z]{4,}", _sin_tildes(texto))
    palabras += [SINONIMOS[p] for p in palabras if p in SINONIMOS]
    return {p[:6] for p in palabras}


def recuperar(relato, k=2):
    """RAG sencillo: las k secciones de tabla_rutas.md con más raíces en común con el relato."""
    texto = open(TABLA, encoding="utf-8").read()
    trozos = [t.strip() for t in re.split(r"\n(?=## )", texto)[1:]]  # cada "## " es un trozo
    q = _raices(relato)
    return sorted(trozos, key=lambda t: len(q & _raices(t)), reverse=True)[:k]


def mensajes_api(relato):
    """Para la API de Hugging Face: el modelo responde JSON con ruta, confianza y motivo."""
    contexto = "\n\n".join(recuperar(relato))
    sistema = (SISTEMA + "\nResponde SOLO un objeto JSON: "
               f'{{"ruta": "<una de {OPCIONES}>", "confianza": <0 a 100>, "motivo": "<una frase>"}}.'
               "\n\nContexto:\n" + contexto)
    return [{"role": "system", "content": sistema}, {"role": "user", "content": relato}]


def mensajes_locales(relato):
    """Para el modelo local: opciones con letra; la confianza sale de la probabilidad de cada letra."""
    lista = "\n".join(f"{l}) {o}" for l, o in zip(LETRAS, OPCIONES))
    contexto = "\n\n".join(recuperar(relato))
    sistema = SISTEMA + "\nElige una opción y responde SOLO con su letra:\n" + lista + "\n\nContexto:\n" + contexto
    return [{"role": "system", "content": sistema}, {"role": "user", "content": relato}]


_local = {}  # modelo y tokenizer, cargados una sola vez


def _json_de(texto):
    texto = re.sub(r"<think>.*?</think>", "", texto, flags=re.S)  # Qwen3 puede emitir razonamiento
    m = re.search(r"\{.*\}", texto, re.S)
    if not m:
        raise ValueError(f"El modelo no devolvió JSON: {texto[:120]!r}")
    return json.loads(m.group(0))


def llamar_local(relato):
    """Agente 1 con un modelo de Hugging Face descargado en modelos/ (corre en CPU).

    La confianza es la probabilidad real que el modelo da a cada letra (softmax sobre las opciones).
    """
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer
    ruta = os.environ.get("MODELO_LOCAL", os.path.join(os.path.dirname(__file__), "modelos", "Qwen2.5-1.5B-Instruct"))
    if not _local:
        _local["tok"] = AutoTokenizer.from_pretrained(ruta)
        # bfloat16: float32 (~6 GB) mata el proceso en esta máquina de 7,4 GB de RAM
        _local["mod"] = AutoModelForCausalLM.from_pretrained(ruta, dtype=torch.bfloat16).eval()
    tok, mod = _local["tok"], _local["mod"]
    entrada = tok.apply_chat_template(mensajes_locales(relato), add_generation_prompt=True,
                                      return_tensors="pt", return_dict=True)
    ids_letras = [tok.encode(l, add_special_tokens=False)[0] for l in LETRAS]
    with torch.no_grad():
        logits = mod(**entrada).logits[0, -1].float()
    p = torch.softmax(logits[ids_letras], 0)
    i = int(p.argmax())
    return {"ruta": OPCIONES[i], "confianza": round(100 * float(p[i])),
            "motivo": f"probabilidad de la opción {LETRAS[i]}: {float(p[i]):.2f}"}


def backend_activo():
    """MOTOR=local usa el modelo descargado; cualquier otro valor usa la API de Hugging Face."""
    return llamar_local if os.environ.get("MOTOR") == "local" else llamar_hf


def llamar_hf(relato):
    """Agente 1 con Hugging Face (API compatible con OpenAI). Necesita HF_TOKEN."""
    token = os.environ.get("HF_TOKEN")
    if not token:
        raise RuntimeError("Falta HF_TOKEN en el entorno")
    cuerpo = json.dumps({
        "model": MODELO_HF,
        "messages": mensajes_api(relato),
        "temperature": 0,
        "max_tokens": 300,
    }).encode("utf-8")
    req = urllib.request.Request(URL_HF, data=cuerpo, headers={
        "Authorization": f"Bearer {token}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        texto = json.load(r)["choices"][0]["message"]["content"]
    return _json_de(texto)


def orientar(relato, backend=None):
    """Devuelve dict con: alerta_123, ruta (o REMITIR), autoridad, norma, confianza, motivo."""
    salida = {"alerta_123": hay_riesgo(relato), "ruta": REMITIR, "autoridad": None,
              "norma": None, "confianza": 0, "motivo": "", "contactos": []}
    try:
        r = (backend or backend_activo())(relato)
    except Exception as e:  # sin token, red caída o JSON inválido: se remite, nunca se inventa
        salida["motivo"] = f"error del modelo: {type(e).__name__}: {e}"
        return salida

    ruta = r.get("ruta")
    try:
        confianza = int(r.get("confianza", 0))
    except (TypeError, ValueError):
        confianza = 0
    salida["confianza"] = confianza
    salida["motivo"] = str(r.get("motivo", ""))

    # Compuerta Jev: ruta válida de la tabla + confianza suficiente; si no, remite a una persona.
    # La confianza viene de la probabilidad del modelo local; con la API de HF sigue siendo autoreportada.
    if ruta in RUTAS and confianza >= UMBRAL:
        salida["ruta"] = ruta
        salida["autoridad"], salida["norma"] = RUTAS[ruta]
    else:
        salida["motivo"] = salida["motivo"] or f"confianza {confianza} < {UMBRAL} o ruta fuera de la tabla"
    salida["contactos"] = _contactos(salida["ruta"])
    return salida


def _contactos(ruta):
    """Hasta 3 contactos del directorio de la ruta (datos/directorios.json). Vacío si no hay archivo o ruta."""
    import directorios  # import local: directorios no depende de motor
    archivo = os.path.join(os.path.dirname(os.path.abspath(__file__)), "datos", "directorios.json")
    if ruta == REMITIR or not os.path.exists(archivo):
        return []
    with open(archivo, encoding="utf-8") as f:
        return directorios.contactos(ruta, json.load(f))[:3]
