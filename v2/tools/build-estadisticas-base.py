"""Genera v2/stats/estadisticas-base.json para la pestaña Estadísticas de la V2.

Render despliega solo la carpeta v2/, así que la V2 no puede leer ../puerta. Este script usa las mismas
funciones de la V1 (puerta/chat.py: cargar_catalogo, cargar_sedes, coordenadas, municipio_base) para que el
mapa, los títulos de trámites y el cruce «dónde faltan oficinas» salgan idénticos a los de la V1.

Uso (desde la raíz del repo, Python 3.12 o más nuevo por la sintaxis de chat.py):
    python3 v2/tools/build-estadisticas-base.py
Volver a correrlo si cambian puerta/datos/sedes.json o puerta/tramites/*.json.
"""
import json
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.normpath(os.path.join(AQUI, "..", ".."))
sys.path.insert(0, os.path.join(RAIZ, "puerta"))
import chat  # noqa: E402

cat, sedes = chat.cargar_catalogo(os.path.join(RAIZ, "puerta", "tramites")), chat.cargar_sedes()
base = {
    "nota": "Generado por v2/tools/build-estadisticas-base.py desde puerta/datos/sedes.json y puerta/tramites/*.json. No editar a mano.",
    "sedes": len(sedes),
    # Centro de cada municipio: [lat, lon, nombre]; lat/lon null si sus sedes no tienen coordenadas.
    "coords": chat.coordenadas(sedes),
    # Títulos de los trámites de la V1, más la remisión a una persona.
    "titulos": {**{t: f["titulo"] for t, f in cat.items()}, chat.REMITIR: "Remitido a una persona"},
    # Pares «municipio|tipo de sede» que sí existen: lo pedido que no está aquí es «dónde faltan oficinas».
    "tiene": sorted({f"{chat.municipio_base(s.get('municipio'))}|{s.get('tipo')}" for s in sedes}),
}
salida = os.path.join(RAIZ, "v2", "stats", "estadisticas-base.json")
os.makedirs(os.path.dirname(salida), exist_ok=True)
with open(salida, "w", encoding="utf-8") as f:
    json.dump(base, f, ensure_ascii=False, separators=(",", ":"))
    f.write("\n")
print(f"{len(base['coords'])} municipios, {len(base['titulos'])} títulos, {len(base['tiene'])} pares sede → {os.path.relpath(salida, RAIZ)}")
