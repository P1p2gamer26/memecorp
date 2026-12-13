"""Mide el primer turno del chat (qué trámite y qué autoridad elige) sobre CSV de casos.

  python evaluar_chat.py ../pruebas/casos_dificiles.csv [...]   # usa columnas relato, ruta_esperada (o tramite)
Necesita Qwen en QWEN_URL. Cuenta acierto de trámite y de puerta (la autoridad, que es lo que mide el jurado).
No mide las preguntas de seguimiento: es la cota baja del sistema completo.
"""
import csv
import os
import sys
import time

import json
import urllib.request

import chat

CHAT = os.environ.get("CHAT_URL", "http://127.0.0.1:8092")


def entender(relato):
    """Pasa por el servidor del chat: una sola copia de e5 en RAM (dos copias tumbaron a Qwen por memoria)."""
    req = urllib.request.Request(f"{CHAT}/v1/entender", json.dumps({"relato": relato}).encode(), {"content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.load(r)

# Rutas viejas (front/js/motor/rutas.js) -> ids del catálogo nuevo (tramites/IDS.md).
EQUIV = {"alimentos_ordinario": "cuota_alimentos", "arriendo_restitucion": "arriendo_propietario_restitucion",
         "deuda_ejecutiva": "deuda_con_documento", "deuda_declarativa": "deuda_sin_documento",
         "deuda_entidad_vigilada": "queja_banco_entidad_financiera", "convivencia_inspector": "convivencia_ruido_molestias",
         "convivencia_policia_en_sitio": "convivencia_rina_ahora"}


def esperado(fila, cat):
    t = fila.get("tramite") or fila["ruta_esperada"]
    return t if t in cat or t == chat.REMITIR else EQUIV.get(t, t)


def medir(ruta_csv, cat):
    filas = list(csv.DictReader(open(ruta_csv, encoding="utf-8-sig")))
    ok = ok_puerta = remitidos = 0
    errores, t0 = [], time.time()
    for f in filas:
        esp = esperado(f, cat)
        try:
            e = entender(f["relato"])
            pred = e["tramite"] if e["certeza"] != "baja" else chat.REMITIR
        except Exception as err:
            pred = chat.REMITIR
            print(f"  error: {err}")
        remitidos += pred == chat.REMITIR
        ok += pred == esp
        p_esp, p_pred = cat.get(esp, {}).get("puerta", esp), cat.get(pred, {}).get("puerta", pred)
        ok_puerta += p_esp == p_pred
        if pred != esp:
            errores.append((f.get("id", ""), esp, pred))
    n = len(filas)
    print(f"\n{os.path.basename(ruta_csv)}: n={n} · trámite {ok}/{n} ({ok / n:.0%}) · puerta {ok_puerta}/{n} "
          f"({ok_puerta / n:.0%}) · remitidos {remitidos} · {(time.time() - t0) / n:.1f} s/caso")
    for i, esp, pred in errores:
        print(f"  {i}: esperado {esp}, obtuvo {pred}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    cat = chat.cargar_catalogo()
    print(f"{len(cat)} trámites en el catálogo")
    for r in sys.argv[1:]:
        medir(r, cat)
