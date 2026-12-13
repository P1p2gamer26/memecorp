"""Capa entrenada de ruta: encoders de Hugging Face, congelados (+ regresión) o ajustados con SetFit.

Uso:
  python capa_entrenada.py                 # compara e5-base, e5-large-instruct y bge-m3
  python capa_entrenada.py --rapido        # solo e5-small, para probar que todo corre
  python capa_entrenada.py --modelos e5-base --modos congelado
Entrena con entrenamiento/*.csv, mide en los tres sets del equipo (nunca entran al entrenamiento),
escribe RESULTADOS_CAPA.md y guarda el mejor en modelos/capa_ruta/.
Corre en CPU y carga un modelo a la vez: la GPU la usa el servidor de Qwen y hay poca RAM.
"""
import argparse
import csv
import gc
import json
import os
import re
import time
import unicodedata
from datetime import datetime

import joblib
import numpy as np
from sklearn.linear_model import LogisticRegression

from motor import OPCIONES, REMITIR, UMBRAL

AQUI = os.path.dirname(os.path.abspath(__file__))
MODELOS_DIR = os.path.join(AQUI, "modelos")
SALIDA = os.path.join(MODELOS_DIR, "capa_ruta")
ENTRENO = [os.path.join(AQUI, "entrenamiento", "relatos_entrenamiento.csv"),
           os.path.join(AQUI, "entrenamiento", "casos_sinteticos.csv")]
EVALUA = [os.path.join(AQUI, "set_casos.csv"),
          os.path.join(AQUI, "..", "pruebas", "casos_nuevos.csv"),
          os.path.join(AQUI, "..", "pruebas", "casos_dificiles.csv")]

INSTRUCCION = "Instruct: Clasifica el relato según la autoridad a la que debe ir la persona\nQuery: "
MODELOS = {  # nombre -> (ruta o id de HF, prefijo)
    "e5-small": (os.path.join(MODELOS_DIR, "multilingual-e5-small"), "query: "),
    "e5-base": (os.path.join(MODELOS_DIR, "multilingual-e5-base"), "query: "),
    "e5-large-instruct": ("intfloat/multilingual-e5-large-instruct", INSTRUCCION),
    "bge-m3": ("BAAI/bge-m3", ""),
}


def normalizar(texto):
    t = unicodedata.normalize("NFD", texto.lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", t).strip()


def etiqueta(fila):
    """Ruta esperada. No se usa debe_remitir_persona: esa columna dice «confirma con una persona»
    (p. ej. violencia va a la Comisaría Y se confirma), no que la ruta sea remitir_persona.
    Mezclarlas inflaba la base «remitir siempre» al 76 %."""
    return fila.get("ruta_esperada") or fila["ruta"]


def leer(ruta):
    with open(ruta, encoding="utf-8-sig") as f:
        return [(r["relato"], etiqueta(r)) for r in csv.DictReader(f)]


def sin_fuga(entreno, evaluacion):
    """Quita del entrenamiento los relatos que también están en evaluación."""
    vistos = {normalizar(t) for t, _ in evaluacion}
    limpio = [(t, y) for t, y in entreno if normalizar(t) not in vistos]
    return limpio, len(entreno) - len(limpio)


def _cargar_st(nombre):
    from sentence_transformers import SentenceTransformer
    ruta, _ = MODELOS[nombre]
    return SentenceTransformer(ruta, device="cpu", cache_folder=MODELOS_DIR)


class Congelado:
    def __init__(self, nombre):
        self.nombre, self.prefijo = nombre, MODELOS[nombre][1]
        self.enc = _cargar_st(nombre)
        self.clf = LogisticRegression(class_weight="balanced", max_iter=3000, C=20)  # embeddings normalizados: C alto o las probabilidades salen planas

    def _emb(self, textos):
        return self.enc.encode([self.prefijo + t for t in textos], normalize_embeddings=True, batch_size=16)

    def entrenar(self, textos, ys, **_):
        self.clf.fit(self._emb(textos), ys)
        return self

    def proba(self, textos):
        return self.clf.predict_proba(self._emb(textos)), list(self.clf.classes_)

    def guardar(self, carpeta):
        os.makedirs(carpeta, exist_ok=True)
        joblib.dump(self.clf, os.path.join(carpeta, "regresion.joblib"))
        json.dump({"modo": "congelado", "modelo": self.nombre}, open(os.path.join(carpeta, "capa.json"), "w"))


class Ajustado:
    def __init__(self, nombre):
        self.nombre, self.prefijo = nombre, MODELOS[nombre][1]

    def entrenar(self, textos, ys, iteraciones=5, epocas=1):
        from datasets import Dataset
        from setfit import SetFitModel, Trainer, TrainingArguments
        self.clases = sorted(set(ys))
        ruta, _ = MODELOS[self.nombre]
        self.mod = SetFitModel.from_pretrained(ruta, cache_dir=MODELOS_DIR, device="cpu")
        datos = Dataset.from_dict({"text": [self.prefijo + t for t in textos],
                                   "label": [self.clases.index(y) for y in ys]})
        args = TrainingArguments(batch_size=8, num_iterations=iteraciones, num_epochs=epocas, report_to="none")
        Trainer(model=self.mod, args=args, train_dataset=datos).train()
        return self

    def proba(self, textos):
        p = self.mod.predict_proba([self.prefijo + t for t in textos])
        return np.asarray(p), self.clases

    def guardar(self, carpeta):
        self.mod.save_pretrained(carpeta)
        json.dump({"modo": "setfit", "modelo": self.nombre, "clases": self.clases},
                  open(os.path.join(carpeta, "capa.json"), "w"))


def medir(capa, filas):
    p, clases = capa.proba([t for t, _ in filas])
    bruto = compuerta = remitidos = 0
    for (_, y), fila in zip(filas, p):
        i = int(fila.argmax())
        pred = clases[i]
        final = pred if fila[i] * 100 >= UMBRAL else REMITIR
        bruto += pred == y
        compuerta += final == y
        remitidos += final == REMITIR
    n = len(filas)
    base = sum(y == REMITIR for _, y in filas)
    return {"n": n, "bruto": bruto / n, "compuerta": compuerta / n, "remitidos": remitidos, "base": base / n}


def correr(modelos, modos, iteraciones, epocas):
    entreno = [f for r in ENTRENO for f in leer(r)]
    sets = {os.path.basename(r): leer(r) for r in EVALUA}
    entreno, quitados = sin_fuga(entreno, [f for s in sets.values() for f in s])
    print(f"Entrenamiento: {len(entreno)} relatos ({quitados} quitados por estar en evaluación).")
    textos, ys = [t for t, _ in entreno], [y for _, y in entreno]
    filas, mejor = [], (-1.0, None)
    for nombre in modelos:
        for modo in modos:
            print(f"\n== {nombre} · {modo}")
            t0 = time.time()
            capa = (Congelado if modo == "congelado" else Ajustado)(nombre)
            capa.entrenar(textos, ys, iteraciones=iteraciones, epocas=epocas)
            seg = time.time() - t0
            res = {s: medir(capa, f) for s, f in sets.items()}
            for s, r in res.items():
                print(f"  {s}: sin compuerta {r['bruto']:.0%} · con compuerta {r['compuerta']:.0%} "
                      f"· remitidos {r['remitidos']}/{r['n']} · base {r['base']:.0%}")
            prom = sum(r["bruto"] for r in res.values()) / len(res)  # la compuerta se calibra aparte
            filas.append((nombre, modo, res, seg, prom))
            if prom > mejor[0]:
                capa.guardar(SALIDA)
                mejor = (prom, f"{nombre} · {modo}")
            del capa
            gc.collect()
    escribir(filas, mejor, len(entreno), quitados)
    print(f"\nMejor: {mejor[1]} ({mejor[0]:.0%} promedio sin compuerta). Guardado en {SALIDA}")


def escribir(filas, mejor, n, quitados):
    nombres = [os.path.basename(r) for r in EVALUA]
    lineas = [f"# Capa entrenada de ruta · {datetime.now():%Y-%m-%d %H:%M}", "",
              f"Entrenamiento: {n} relatos sintéticos ({quitados} quitados por fuga). "
              f"Compuerta: si la probabilidad no llega a {UMBRAL} %, se remite a una persona. "
              "Celdas: sin compuerta (con compuerta). Promedio: sin compuerta.", "",
              "| Modelo | Modo | " + " | ".join(nombres) + " | Promedio | Entrenar (s) |",
              "|---|---|" + "---|" * len(nombres) + "---|---|"]
    for nombre, modo, res, seg, prom in filas:
        celdas = [f"{res[s]['bruto']:.0%} ({res[s]['compuerta']:.0%})" for s in nombres]
        lineas.append(f"| {nombre} | {modo} | " + " | ".join(celdas) + f" | **{prom:.0%}** | {seg:.0f} |")
    bases = ", ".join(f"{s} {filas[0][2][s]['base']:.0%}" for s in nombres) if filas else ""
    lineas += ["", f"Base «remitir siempre»: {bases}.", f"Mejor: **{mejor[1]}**, guardado en `modelos/capa_ruta/`."]
    open(os.path.join(AQUI, "RESULTADOS_CAPA.md"), "w", encoding="utf-8").write("\n".join(lineas) + "\n")


_capa = {}


def clasificar(relato):
    """(ruta, probabilidad, top3) con la capa guardada. La carga una vez."""
    if "c" not in _capa:
        meta = json.load(open(os.path.join(SALIDA, "capa.json")))
        if meta["modo"] == "setfit":
            from setfit import SetFitModel
            c = Ajustado(meta["modelo"])
            c.mod, c.clases = SetFitModel.from_pretrained(SALIDA, device="cpu"), meta["clases"]
        else:
            c = Congelado(meta["modelo"])
            c.clf = joblib.load(  # archivo propio, generado por guardar() en este PC; nunca uno descargado
os.path.join(SALIDA, "regresion.joblib"))
        _capa["c"] = c
    p, clases = _capa["c"].proba([relato])
    orden = p[0].argsort()[::-1][:3]
    top3 = [(clases[i], float(p[0][i])) for i in orden]
    ruta, prob = top3[0]
    assert ruta in OPCIONES, ruta
    return ruta, prob, top3


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--rapido", action="store_true")
    ap.add_argument("--modelos", nargs="+", default=["e5-base", "e5-large-instruct", "bge-m3"], choices=list(MODELOS))
    ap.add_argument("--modos", nargs="+", default=["congelado", "setfit"], choices=["congelado", "setfit"])
    ap.add_argument("--iteraciones", type=int, default=5)
    ap.add_argument("--epocas", type=int, default=1)
    a = ap.parse_args()
    if a.rapido:
        correr(["e5-small"], ["congelado", "setfit"], 1, 1)
    else:
        correr(a.modelos, a.modos, a.iteraciones, a.epocas)
