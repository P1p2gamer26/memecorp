"""Cliente de Jev (TypeSafe AI): decide la ruta con probabilidad calibrada.

Usa JEV_API_KEY del entorno (formato jv_live_...). Cada llamada cuesta centavos de dólar y se prepaga.
Docs: https://jevtypesafeai.com/docs (endpoint /api/v1/decide, tipo 'choice').
"""
import json
import os
import urllib.request

URL = "https://jevtypesafeai.com/api/v1/decide"


def cuerpo(relato, opciones):
    """opciones: {ruta: descripción}. Jev devuelve la opción elegida, una probabilidad por opción y la confianza."""
    return {
        "state": relato,
        "questions": {"ruta": {
            "type": "choice",
            "instructions": "¿A qué autoridad debe acudir la persona según su relato? Elige 'remitir_persona' si no hay certeza.",
            "criteria": opciones,
        }},
    }


def decidir(relato, opciones):
    clave = os.environ.get("JEV_API_KEY")
    if not clave:
        raise RuntimeError("Falta JEV_API_KEY en el entorno")
    req = urllib.request.Request(URL, data=json.dumps(cuerpo(relato, opciones)).encode("utf-8"), headers={
        "Authorization": f"Bearer {clave}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        resp = json.load(r)
    respuesta = resp["answers"]["ruta"]  # forma exacta por confirmar con la primera llamada real
    return respuesta["choice"], round(100 * float(respuesta["confidence"]))
