"""Carga en ClickHouse (tabla casos_oficiales) totales oficiales de conflictos por municipio, desde datos.gov.co.

  python cargar_oficiales.py            # todas las fuentes
  python cargar_oficiales.py --probar   # descarga y mapea, sin insertar
Solo totales agregados (GROUP BY en Socrata): nunca filas de personas. Recargar es seguro: la tabla es
ReplacingMergeTree(cargado) y la última carga reemplaza a la anterior (consultar con FINAL).
Cada fuente mide algo distinto (denuncias, exámenes médicos, solicitudes de conciliación): no se suman entre sí.
"""
import json
import sys
import urllib.parse
import urllib.request
from datetime import datetime

import chat

SOCRATA = "https://www.datos.gov.co/resource/{}.json"
PAGINA = 50000
DIAS = {"lunes": 1, "martes": 2, "miercoles": 3, "jueves": 4, "viernes": 5, "sabado": 6, "domingo": 7}
MESES = {m: i for i, m in enumerate(["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto",
                                     "septiembre", "octubre", "noviembre", "diciembre"], 1)}
POLICIA_ANIOS = "fecha_hecho like '%/2024' OR fecha_hecho like '%/2025' OR fecha_hecho like '%/2026'"

# SICAAC: subtema (o asunto) de la conciliación -> trámite del chat. Lo que no encaja queda «otro», con su detalle.
SICAAC = {"ALIMENTOS": "cuota_alimentos", "ALIMENTOS DE ADULTO MAYOR": "cuota_alimentos",
          "CUSTODIA Y RÉGIMEN SOBRE MENORES E INCAPACES": "custodia_visitas",
          "DECLARACION DE UNIÓN MARITAL DE HECHO": "union_marital_hecho",
          "DISOLUCIÓN Y LIQUIDACIÓN LA SOCIEDAD PATRIMONIAL DE HECHO": "union_marital_hecho",
          "DISOLUCIÓN Y LIQUIDACIÓN DE LA SOCIEDAD CONYUGAL": "divorcio_mutuo_acuerdo",
          "ARRENDAMIENTO DE VIVIENDA": "arriendo_propietario_restitucion",
          "PREVENCIÓN DE VIOLENCIA INTRAFAMILIAR": "violencia_intrafamiliar",
          "MUTUO DISTINTO DE OPERACIONES DE CRÉDITO REALIZADAS POR ESTABLECIMIENTOS DE CRÉDITO Y SOCIEDADES DE SERVICIOS FINANCIEROS": "deuda_sin_documento"}
SICAAC_ASUNTO = {"TÍTULOS VALORES": "deuda_con_documento", "CONSUMO": "consumidor_garantia"}


def menor(texto):
    t = chat.normalizar(texto or "")
    return "si" if ("menor" in t or "adolescente" in t) else "no" if ("adulto" in t or "mayor" in t) else ""


def base(conjunto, fuente, tramite, detalle, dane, municipio, depto, cantidad, **otros):
    return {"fuente": fuente, "conjunto": conjunto, "tramite": tramite, "detalle": (detalle or "")[:120],
            "codigo_dane": (dane or "")[:5].zfill(5) if dane else "", "municipio": chat.municipio_base(municipio),
            "departamento": chat.municipio_base(depto), "anio": 0, "mes": 0, "fecha": "1970-01-01", "dia_semana": 0,
            "rango_hora": "", "menor": "", "cantidad": int(float(cantidad or 0)), **otros}


def con_fecha(d):
    return {"anio": d.year, "mes": d.month, "fecha": d.isoformat(), "dia_semana": d.isoweekday()}


def policia(tramite_menor, tramite_adulto, conjunto, fuente):
    def f(r):
        d = datetime.strptime(r["fecha_hecho"], "%d/%m/%Y").date()
        m = menor(r.get("grupo_etario"))
        return base(conjunto, fuente, tramite_menor if m == "si" else tramite_adulto, r.get("grupo_etario"),
                    r.get("codigo_dane"), r.get("municipio"), r.get("departamento"), r["n"], menor=m, **con_fecha(d))
    return f


def medicina_legal(tramite_menor, tramite_adulto, conjunto, fuente):
    def f(r):
        m = menor(r.get("grupo_mayor_menor_de_edad"))
        return base(conjunto, fuente, tramite_menor if m == "si" else tramite_adulto, "", r.get("codigo_dane_municipio"),
                    r.get("municipio_del_hecho_dane"), r.get("departamento_del_hecho_dane"), r["n"], menor=m,
                    anio=int(r["a_o_del_hecho"]), mes=MESES.get(chat.normalizar(r.get("mes_del_hecho") or ""), 0),
                    dia_semana=DIAS.get(chat.normalizar(r.get("dia_del_hecho") or ""), 0),
                    rango_hora=r.get("rango_de_hora_del_hecho_x_3_horas") or "")
    return f


def hurto(r):
    d = datetime.fromisoformat(r["fecha_hecho"][:10]).date()
    return base("4rxi-8m8d", "Policía Nacional", "hurto_celular", "hurto a personas (todas las modalidades)",
                r.get("cod_muni"), r.get("municipio"), r.get("departamento"), r["n"], **con_fecha(d))


def sicaac(r):
    sub, asunto = r.get("sic_nombre_clasificacion_asunto") or "", r.get("sic_nombre_asunto") or ""
    t = SICAAC.get(sub) or SICAAC_ASUNTO.get(asunto)
    if not t and r.get("sic_area") == "LABORAL":
        t = "despido_o_salarios_no_pagados"
    return base("xm4c-2rks", "MinJusticia (SICAAC)", t or "otro", f"{asunto} / {sub}", r.get("sic_codigo_dane"),
                r.get("sic_ciudad"), r.get("sic_departamento"), round(float(r["n"])), anio=int(r["sic_anio"]))


def convivencia(r):
    t = "convivencia_rina_ahora" if "reñir" in r["numeral"].lower() else "convivencia_ruido_molestias"
    return base("3mr9-57sy", "Policía Nacional (RNMC)", t, r["numeral"], "", r.get("municipio"), r.get("departamento"), r["n"])


# (conjunto, SELECT ... WHERE ... GROUP BY, mapeo). Los GROUP BY son también el ORDER BY, para paginar estable.
FUENTES = [
    ("vuyt-mqpw", "codigo_dane, municipio, departamento, fecha_hecho, grupo_etario", POLICIA_ANIOS, "sum(cantidad::number)",
     policia("violencia_intrafamiliar", "violencia_intrafamiliar", "vuyt-mqpw", "Policía Nacional")),
    ("fpe5-yrmw", "codigo_dane, municipio, departamento, fecha_hecho, grupo_etario", POLICIA_ANIOS, "sum(cantidad::number)",
     policia("derechos_menor_icbf", "denuncia_penal", "fpe5-yrmw", "Policía Nacional")),
    ("ers2-kerr", "a_o_del_hecho, mes_del_hecho, dia_del_hecho, rango_de_hora_del_hecho_x_3_horas, codigo_dane_municipio, "
                  "municipio_del_hecho_dane, departamento_del_hecho_dane, grupo_mayor_menor_de_edad",
     "a_o_del_hecho in ('2022', '2023', '2024')", "count(*)",
     medicina_legal("violencia_intrafamiliar", "violencia_intrafamiliar", "ers2-kerr", "Medicina Legal")),
    ("hyqu-diue", "a_o_del_hecho, mes_del_hecho, dia_del_hecho, rango_de_hora_del_hecho_x_3_horas, codigo_dane_municipio, "
                  "municipio_del_hecho_dane, departamento_del_hecho_dane, grupo_mayor_menor_de_edad",
     "a_o_del_hecho in ('2022', '2023', '2024')", "count(*)",
     medicina_legal("derechos_menor_icbf", "denuncia_penal", "hyqu-diue", "Medicina Legal")),
    ("4rxi-8m8d", "cod_muni, municipio, departamento, fecha_hecho", "fecha_hecho >= '2024-01-01'", "sum(cantidad::number)", hurto),
    ("xm4c-2rks", "sic_anio, sic_codigo_dane, sic_ciudad, sic_departamento, sic_area, sic_nombre_asunto, sic_nombre_clasificacion_asunto",
     "sic_anio in ('2018', '2019', '2020', '2021', '2022', '2023', '2024', '2025')", "sum(sic_solicitudes_conciliacion::number)", sicaac),
    ("3mr9-57sy", "departamento, municipio, numeral",
     "upper(numeral) like '%REÑIR%' OR upper(numeral) like '%RUIDO%' OR upper(numeral) like '%SONIDO%'", "sum(cantidad::number)", convivencia),
]


def agrupar(filas):
    """Suma las filas que quedan con la misma clave tras mapear (p. ej. centros poblados de un municipio).
    Sin esto, ReplacingMergeTree se queda con una y descarta las demás."""
    suma = {}
    for f in filas:
        k = tuple((c, v) for c, v in f.items() if c != "cantidad")
        suma[k] = suma.get(k, 0) + f["cantidad"]
    return [{**dict(k), "cantidad": n} for k, n in suma.items()]


def descargar(conjunto, grupo, donde, cuenta):
    offset = 0
    while True:
        q = f"SELECT {grupo}, {cuenta} AS n WHERE {donde} GROUP BY {grupo} ORDER BY {grupo} LIMIT {PAGINA} OFFSET {offset}"
        with urllib.request.urlopen(SOCRATA.format(conjunto) + "?$query=" + urllib.parse.quote(q), timeout=300) as r:
            filas = json.load(r)
        yield from filas
        if len(filas) < PAGINA:
            return
        offset += PAGINA


def insertar(filas):
    url, cred = chat.os.environ.get("CLICKHOUSE_URL"), chat.os.environ.get("CLICKHOUSE_ESCRIBE")
    if not url or not cred:
        raise SystemExit("Falta CLICKHOUSE_URL o CLICKHOUSE_ESCRIBE en memecorp/.env")
    for i in range(0, len(filas), PAGINA):
        cuerpo = "\n".join(json.dumps(f, ensure_ascii=False) for f in filas[i:i + PAGINA]).encode()
        req = urllib.request.Request(url.rstrip("/") + "/?query=" + chat.quote("INSERT INTO casos_oficiales FORMAT JSONEachRow"),
                                     cuerpo, {"authorization": "Basic " + chat.base64.b64encode(cred.encode()).decode()})
        urllib.request.urlopen(req, timeout=120).close()


def main():
    probar = "--probar" in sys.argv
    chat.cargar_env()
    ahora = datetime.now(chat.BOGOTA).strftime("%Y-%m-%d %H:%M:%S")
    for conjunto, grupo, donde, cuenta, mapear in FUENTES:
        filas, malas = [], 0
        for r in descargar(conjunto, grupo, donde, cuenta):
            try:
                f = mapear(r)
            except (KeyError, ValueError, TypeError):
                malas += 1  # filas de resumen o fechas rotas que traen algunos conjuntos
                continue
            if f["cantidad"] > 0:
                filas.append({**f, "cargado": ahora})
        filas = agrupar(filas)
        total = sum(f["cantidad"] for f in filas)
        print(f"{conjunto}: {len(filas)} filas, {total} casos, {malas} descartadas" + ("" if probar else ", insertando…"))
        if not probar and filas:
            insertar(filas)


if __name__ == "__main__":
    main()
