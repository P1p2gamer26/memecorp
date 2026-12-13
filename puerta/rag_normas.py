"""RAG sobre normas reales (Croma / Gestor Normativo): un trozo por artículo, embeddings e5.

Mide la recuperación: para cada caso, ¿alguno de los k artículos más parecidos viene de una norma de la ruta esperada?
No mide la ruta final (eso es el clasificador y Jev).
"""
import csv
import glob
import json
import os
import re
import sys

from rag_e5 import embeber

RAIZ = os.path.dirname(os.path.abspath(__file__))

# norma -> grupo de ruta que la respalda (una norma puede servir a varias rutas)
NORMA_A_RUTAS = {
    "1098": {"alimentos_ordinario"},
    "294": {"violencia_intrafamiliar"},
    "2126": {"violencia_intrafamiliar"},
    "820": {"arriendo_restitucion"},
    "1564": {"arriendo_restitucion", "deuda_ejecutiva"},
    "2220": {"deuda_declarativa"},
    "1801": {"convivencia_inspector", "convivencia_policia_en_sitio"},
}

_ART = re.compile(r"(?im)^\s*ART[ÍI]CULO\s+(\d+)")


def trozos_de_normas():
    """[(numero_norma, articulo, texto)] a partir de corpus/normas/*.json."""
    salida = []
    for ruta in sorted(glob.glob(os.path.join(RAIZ, "corpus", "normas", "*.json"))):
        d = json.load(open(ruta, encoding="utf-8"))
        num = os.path.basename(ruta).replace(".json", "")
        texto = d["respuesta"]["norm"]["content"]["text"]
        cortes = [m.start() for m in _ART.finditer(texto)]
        for i, ini in enumerate(cortes):
            fin = cortes[i + 1] if i + 1 < len(cortes) else len(texto)
            trozo = re.sub(r"\s+", " ", texto[ini:fin]).strip()
            if len(trozo) >= 60:  # descarta encabezados sueltos
                salida.append((num, _ART.match(texto[ini:]).group(1), trozo[:1200]))
    return salida


def indice():
    import torch
    trozos = trozos_de_normas()
    textos = [t for _, _, t in trozos]
    # por lotes: embeber todo de una vez agotó la RAM de esta máquina (7,4 GB)
    vec = torch.cat([embeber(textos[i:i + 32], "passage: ") for i in range(0, len(textos), 32)])
    return trozos, vec


def recuperar(relato, trozos, vec, k=5):
    q = embeber([relato], "query: ")
    sim = (q @ vec.T)[0].tolist()
    orden = sorted(range(len(trozos)), key=lambda i: sim[i], reverse=True)[:k]
    return [(trozos[i][0], trozos[i][1], round(sim[i], 3)) for i in orden]


def esperado(fila):
    return fila["ruta_esperada"] if fila.get("debe_remitir_persona") != "si" else None


def main(archivos, k=5):
    trozos, vec = indice()
    print(f"{len(trozos)} artículos indexados de {len({n for n, _, _ in trozos})} normas")
    for ruta_csv in archivos:
        filas = [f for f in csv.DictReader(open(ruta_csv, encoding="utf-8-sig")) if esperado(f)]
        hit = 0
        for f in filas:
            rutas = NORMA_A_RUTAS  # norma -> rutas que respalda
            esp = esperado(f)
            top = recuperar(f["relato"], trozos, vec, k)
            if any(esp in rutas.get(num, set()) for num, _, _ in top):
                hit += 1
        n = len(filas)
        print(f"{os.path.basename(ruta_csv)}: recuperación@{k} {hit}/{n} ({hit / n:.0%}) con casos de ruta conocida")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit("Uso: python rag_normas.py archivo.csv [...]")
    main(sys.argv[1:])
