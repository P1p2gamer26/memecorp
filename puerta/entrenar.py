"""Clasificador pequeño de ruta: TF-IDF de caracteres + regresión logística. Sin LLM, sin datos personales.

Uso: python entrenar.py ARCHIVO.csv [ARCHIVO2.csv ...]
Entrena con entrenamiento/relatos_entrenamiento.csv y mide en los CSV que se pasen (no se mezclan).
"""
import csv
import os
import sys

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline, make_union

from motor import REMITIR, UMBRAL

AQUI = os.path.dirname(__file__)
ENTRENO = os.path.join(AQUI, "entrenamiento", "relatos_entrenamiento.csv")


def modelo():
    vec = make_union(TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True),
                     TfidfVectorizer(analyzer="word", ngram_range=(1, 2), sublinear_tf=True))
    return make_pipeline(vec, LogisticRegression(max_iter=2000, class_weight="balanced", alpha=0.1))  # alpha = 1/C


def esperado(fila):
    return REMITIR if fila["debe_remitir_persona"] == "si" else fila["ruta_esperada"]


def main(evaluar):
    tren = list(csv.DictReader(open(ENTRENO, encoding="utf-8")))
    clf = modelo().fit([f["relato"] for f in tren], [f["ruta"] for f in tren])
    print(f"Entrenado con {len(tren)} relatos, {len(set(f['ruta'] for f in tren))} clases.")
    for ruta in evaluar:
        filas = list(csv.DictReader(open(ruta, encoding="utf-8-sig")))
        probs = clf.predict_proba([f["relato"] for f in filas])
        ok_bruto = ok_jev = remitidos = 0
        for f, p in zip(filas, probs):
            i = p.argmax()
            pred = clf.classes_[i]
            ok_bruto += pred == esperado(f)
            # compuerta Jev: si la probabilidad no llega al umbral, se remite a una persona
            final = pred if p[i] * 100 >= UMBRAL else REMITIR
            remitidos += final == REMITIR
            ok_jev += final == esperado(f)
        n = len(filas)
        print(f"\n{os.path.basename(ruta)}: n={n}")
        print(f"  sin compuerta: {ok_bruto}/{n} ({ok_bruto / n:.0%})")
        print(f"  con Jev {UMBRAL} %: {ok_jev}/{n} ({ok_jev / n:.0%}), remitidos {remitidos}")
        base = sum(esperado(f) == REMITIR for f in filas)  # línea base: remitir a todos
        print(f"  base 'remitir siempre': {base}/{n} ({base / n:.0%})")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit("Uso: python entrenar.py ARCHIVO.csv [...]")
    main(sys.argv[1:])
