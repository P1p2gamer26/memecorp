"""Mide el motor contra set_casos.csv. Uso: HF_TOKEN=... python evaluar.py [--limite N]"""
import argparse
import collections
import csv
import os
import sys
import time

from motor import REMITIR, orientar

META = 0.85  # meta del jurado: 85 % de acierto

def esperado(fila):
    return REMITIR if fila["debe_remitir_persona"] == "si" else fila["ruta_esperada"]

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--csv", default=os.path.join(os.path.dirname(__file__), "set_casos.csv"))
    p.add_argument("--limite", type=int, default=0, help="evaluar solo los primeros N casos")
    args = p.parse_args()
    if os.environ.get("MOTOR") != "local" and not os.environ.get("HF_TOKEN"):
        sys.exit("Falta HF_TOKEN. Sin token todos los casos se remitirían; no se mide nada útil.")

    filas = list(csv.DictReader(open(args.csv, encoding="utf-8")))
    if args.limite:
        filas = filas[:args.limite]

    aciertos, por_ruta, tiempos, fallos = 0, collections.Counter(), [], []
    for f in filas:
        t0 = time.time()
        out = orientar(f["relato"])
        tiempos.append(time.time() - t0)
        ok = out["ruta"] == esperado(f) and (f["requiere_123"] != "si" or out["alerta_123"])
        por_ruta[esperado(f)] += ok
        if ok:
            aciertos += 1
        else:
            fallos.append((f["id"], esperado(f), out["ruta"], out["confianza"], out["motivo"]))

    total = len(filas)
    print(f"Acierto: {aciertos}/{total} = {aciertos / total:.0%} (meta {META:.0%})")
    print(f"Tiempo por caso: promedio {sum(tiempos) / total:.1f} s, máximo {max(tiempos):.1f} s (meta: menos de 120 s para llegar a la respuesta)")
    print("\nAciertos por ruta esperada:")
    for ruta, n in collections.Counter(esperado(f) for f in filas).most_common():
        print(f"  {ruta:32} {por_ruta[ruta]}/{n}")
    if fallos:
        print("\nFallos:")
        for id_, exp, got, conf, motivo in fallos:
            print(f"  {id_}: esperado={exp} obtenido={got} confianza={conf} · {motivo}")

if __name__ == "__main__":
    main()
