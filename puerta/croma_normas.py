"""Descarga normas colombianas desde Croma (Gestor Normativo de Función Pública) para el índice RAG.

Uso: python croma_normas.py  -> puerta/corpus/normas/<numero>.json
Usa la clave CROMA_API_KEY de memecorp/.env. Cada búsqueda y cada texto gastan créditos del plan.
Solo normas públicas. No guarda nada de personas.
"""
import json
import os
import urllib.request
from datetime import date

RAIZ = os.path.dirname(os.path.abspath(__file__))
SALIDA = os.path.join(RAIZ, "corpus", "normas")
BASE = "https://api.croma.run"

# (tipo, número, año) de las normas de referencia de tabla_rutas.md
NORMAS = [
    ("ley", "1098", 2006),  # Código de la Infancia y la Adolescencia: alimentos
    ("ley", "294", 1996),   # Violencia intrafamiliar
    ("ley", "2126", 2021),  # Comisarías de familia
    ("ley", "820", 2003),   # Arrendamiento de vivienda urbana
    ("ley", "1564", 2012),  # Código General del Proceso
    ("ley", "2220", 2022),  # Conciliación
    ("ley", "1801", 2016),  # Código Nacional de Policía y Convivencia
]


def _post(ruta, cuerpo, clave):
    req = urllib.request.Request(BASE + ruta, data=json.dumps(cuerpo).encode("utf-8"), headers={
        "Authorization": f"Bearer {clave}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.load(r)


def main():
    clave = os.environ.get("CROMA_API_KEY")
    if not clave:
        raise SystemExit("Falta CROMA_API_KEY. Carga memecorp/.env antes de correr.")
    os.makedirs(SALIDA, exist_ok=True)
    for tipo, numero, anio in NORMAS:
        busqueda = _post("/co/funcion-publica/norms-search/v1",
                         {"query": f"{tipo} {numero} de {anio}", "document_type": tipo, "year": anio}, clave)["data"]
        hit = next((r for r in busqueda["results"] if r.get("number_key") == numero), None)
        if not hit:
            print(f"no encontrada: {tipo} {numero} de {anio}")
            continue
        norma = _post("/co/funcion-publica/norm/v1", {"norm_id": hit["id"], "limit": 1000000}, clave)
        registro = {"fuente": "Croma / Gestor Normativo de Función Pública", "norm_id": hit["id"],
                    "titulo": hit["title"], "resumen": hit.get("summary"), "fecha_consulta": date.today().isoformat(),
                    "respuesta": norma.get("data", norma)}
        with open(os.path.join(SALIDA, f"{numero}.json"), "w", encoding="utf-8") as f:
            json.dump(registro, f, ensure_ascii=False, indent=2)
        print(f"ok: {hit['title']} (id {hit['id']})")


if __name__ == "__main__":
    main()
