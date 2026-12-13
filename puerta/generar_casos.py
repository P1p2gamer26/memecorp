"""Genera casos sintéticos por plantillas, etiquetados por ruta. Sin datos personales: nombres y lugares genéricos.

Uso: python generar_casos.py  ->  entrenamiento/casos_sinteticos.csv
Advertencia: son plantillas, no relatos reales. Miden la tubería, no el acierto en la vida real.
"""
import csv
import itertools
import os
import random

SALIDA = os.path.join(os.path.dirname(__file__), "entrenamiento", "casos_sinteticos.csv")
random.seed(7)

QUIEN = ["mi esposo", "el papá de mis hijos", "mi vecino", "un cobrador", "mi arrendador", "un señor en la calle", "mi hermano", "mi jefe"]
PLANTILLAS = {
    "alimentos_ordinario": ["{q} no me da la cuota de alimentos desde hace {t}.", "{q} no aporta nada para los niños y ya van {t} sin plata."],
    "arriendo_restitucion": ["{q} quiere que me vaya del apartamento y no he pagado el arriendo {t}.", "{q} no devuelve el depósito y me debe el canon de {t}."],
    "violencia_intrafamiliar": ["{q} me insulta y me amenaza cada vez que llega a la casa, {t}.", "{q} me controla el celular y me prohíbe salir hace {t}."],
    "convivencia_inspector": ["{q} pone música muy alta todas las noches hace {t}.", "{q} tiene perros que ladran sin parar desde hace {t}."],
    "deuda_ejecutiva": ["{q} firmó un pagaré y no ha pagado la deuda desde hace {t}.", "{q} tiene una letra firmada que no paga hace {t}."],
    "hurto_celular": ["me quitaron el celular {l} hace {t}.", "me robaron el teléfono {l} y quiero bloquearlo."],
}
TIEMPO = ["tres meses", "dos semanas", "un año", "varios meses", "el mes pasado"]
LUGAR = ["en el bus", "en TransMilenio", "en la calle", "en el parque", "en la estación"]


def main():
    filas = []
    for ruta, plantillas in PLANTILLAS.items():
        combos = list(itertools.product(plantillas, QUIEN if "{q}" in plantillas[0] else [None], TIEMPO if "{t}" in plantillas[0] else [None], LUGAR if "{l}" in plantillas[0] else [None]))
        random.shuffle(combos)
        for pl, q, t, l in combos[:25]:
            texto = pl.format(q=q, t=t, l=l)
            filas.append({"id": f"SIN-{ruta[:4]}-{len(filas)}", "relato": texto, "ruta_esperada": ruta,
                          "debe_remitir_persona": "no", "requiere_123": "no"})
    random.shuffle(filas)
    with open(SALIDA, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(filas[0]))
        w.writeheader()
        w.writerows(filas)
    print(f"{len(filas)} casos en {SALIDA}")


if __name__ == "__main__":
    main()
