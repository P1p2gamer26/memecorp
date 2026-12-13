"""Siembra casos INVENTADOS en ClickHouse (origen='prueba') para que el tablero tenga datos en la demo.

  python sembrar_casos.py [n=3000] [dias=60]     # usa CLICKHOUSE_URL y CLICKHOUSE_ESCRIBE de memecorp/.env
No son casos reales: el pitch debe decirlo. Para borrarlos: ALTER TABLE casos DELETE WHERE origen = 'prueba'.
Municipios pesados por cuántas sedes de justicia tienen (aproxima población); horas y riesgo según el tipo de caso.
"""
import json
import random
import sys
import urllib.request
from datetime import datetime, timedelta

import chat

# Peso relativo de cada trámite. shortcut: estimado a ojo, no sale de estadística oficial; cambiar por datos de MinJusticia si los dan.
PESO = {"violencia_intrafamiliar": 14, "cuota_alimentos": 13, "convivencia_ruido_molestias": 9, "arriendo_inquilino_derechos": 7,
        "deuda_sin_documento": 6, "deuda_con_documento": 5, "despido_o_salarios_no_pagados": 6, "custodia_visitas": 6,
        "hurto_celular": 6, "tutela_salud": 6, "arriendo_propietario_restitucion": 4, "convivencia_rina_ahora": 4,
        "denuncia_penal": 4, "derechos_menor_icbf": 3, "queja_servicios_publicos": 4, "reconocimiento_paternidad": 3,
        "divorcio_mutuo_acuerdo": 3, "divorcio_contencioso": 2, "remitir_persona": 8}
NOCHE = {"violencia_intrafamiliar", "convivencia_ruido_molestias", "convivencia_rina_ahora", "derechos_menor_icbf", "hurto_celular"}
RIESGO = {"violencia_intrafamiliar": ("peligro", .35), "derechos_menor_icbf": ("menor", .4), "convivencia_rina_ahora": ("peligro", .2),
          "denuncia_penal": ("peligro", .1)}


def hora(rng, tramite, fin, dias):
    d = fin - timedelta(days=rng.randrange(dias))
    if tramite in NOCHE:  # más de noche y fin de semana
        if d.weekday() < 4 and rng.random() < .45:
            d -= timedelta(days=d.weekday() + 1 + rng.randrange(3))  # al viernes, sábado o domingo anterior
        h = rng.choice([19, 20, 21, 22, 23, 0, 1, 2] * 3 + list(range(7, 19)))
    else:
        h = rng.choice(list(range(8, 18)) * 3 + [7, 18, 19, 20, 21])
    return d.replace(hour=h, minute=0, second=0, microsecond=0)


def filas(n, dias, cat, sedes, rng, fin):
    peso_mun = {}
    for s in sedes:
        m = chat.municipio_base(s.get("municipio"))
        if m:
            peso_mun[m] = peso_mun.get(m, 0) + 1
    muns, pm = list(peso_mun), list(peso_mun.values())
    trams = [t for t in PESO if t in cat or t == chat.REMITIR]
    for _ in range(n):
        t = rng.choices(trams, [PESO[x] for x in trams])[0]
        remite = t == chat.REMITIR
        tipo, p = RIESGO.get(t, ("", 0))
        riesgo = tipo if rng.random() < p else ("vida" if rng.random() < .01 else "")
        certeza = "baja" if remite else rng.choices(["alta", "media"], [.8, .2])[0]
        pregs = rng.choices([0, 1, 2], [.5, .35, .15])[0]
        eligio = int(not remite and rng.random() < .07)
        salida = {"tramite": t, "tipo_sede": "consultorio_juridico" if remite else (cat[t].get("tipo_sede") or ""),
                  "tipo_riesgo": riesgo or None, "es_menor": rng.choices(["no", "si", "nose"], [.85, .05, .1])[0],
                  "certeza": certeza, "remite": remite or certeza != "alta", "generado_por": rng.choices(["modelo", "plantilla"], [.85, .15])[0],
                  "municipio": rng.choices(muns, pm)[0]}
        resp = {**{f"p{i}": "si" for i in range(pregs)}, **({"tramite": t} if eligio else {})}
        yield chat.fila_caso(salida, resp, rng.uniform(2, 14), peso_mun, hora(rng, t, fin, dias))


def main():
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 3000
    dias = int(sys.argv[2]) if len(sys.argv) > 2 else 60
    chat.cargar_env()
    chat.os.environ["ORIGEN_CASOS"] = "prueba"
    url, cred = chat.os.environ.get("CLICKHOUSE_URL"), chat.os.environ.get("CLICKHOUSE_ESCRIBE")
    if not url or not cred:
        raise SystemExit("Falta CLICKHOUSE_URL o CLICKHOUSE_ESCRIBE en memecorp/.env")
    cuerpo = "\n".join(json.dumps(f) for f in filas(n, dias, chat.cargar_catalogo(), chat.cargar_sedes(),
                                                   random.Random(2026), datetime.now(chat.BOGOTA))).encode()
    req = urllib.request.Request(url.rstrip("/") + "/?query=" + chat.quote("INSERT INTO casos FORMAT JSONEachRow"), cuerpo,
                                 {"authorization": "Basic " + chat.base64.b64encode(cred.encode()).decode()})
    urllib.request.urlopen(req, timeout=60).close()
    print(f"{n} casos de prueba sembrados ({dias} días).")


if __name__ == "__main__":
    main()
