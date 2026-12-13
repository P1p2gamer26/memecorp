"""Mide el RAG con e5 y Jev sobre uno o más CSV. Uso: python evaluar_e5.py archivo.csv [...]

Para cada set reporta: acierto del argmax (sin Jev), acierto con Jev, casos remitidos y la línea base 'remitir siempre'.
"""
import csv
import os
import sys

from motor import REMITIR
from rag_e5 import clasificar


def esperado(f):
    return REMITIR if f.get("debe_remitir_persona") == "si" else f["ruta_esperada"]


def main(archivos):
    for ruta_csv in archivos:
        filas = list(csv.DictReader(open(ruta_csv, encoding="utf-8-sig")))
        n = len(filas)
        arg_ok = jev_ok = remitidos = 0
        for f in filas:
            ruta, conf, por_ruta = clasificar(f["relato"])
            mejor = max(por_ruta, key=por_ruta.get)
            arg_ok += mejor == esperado(f)
            jev_ok += ruta == esperado(f)
            remitidos += ruta == REMITIR
        base = sum(esperado(f) == REMITIR for f in filas)
        print(f"\n{os.path.basename(ruta_csv)} (n={n})")
        print(f"  argmax sin Jev: {arg_ok}/{n} ({arg_ok / n:.0%})")
        print(f"  con Jev:        {jev_ok}/{n} ({jev_ok / n:.0%}), remitidos {remitidos}")
        print(f"  base 'remitir siempre': {base}/{n} ({base / n:.0%})")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit("Uso: python evaluar_e5.py archivo.csv [...]")
    main(sys.argv[1:])
