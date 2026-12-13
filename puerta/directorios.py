"""Directorios abiertos de autoridades (Bogotá) para la respuesta '¿a dónde voy?'.

Uso: python directorios.py  ->  puerta/datos/directorios.json (carpeta datos/ ignorada por git)
Solo campos de contacto de entidades públicas. No guarda nombres de servidores públicos
(NOMBRE_INSPECTOR, EPOCONTACT) ni otros datos de personas.
"""
import datetime
import json
import os
import urllib.parse
import urllib.request

SALIDA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "datos", "directorios.json")
HOY = datetime.date.today().isoformat()

FUENTES = {
    "comisarias_familia": {
        "url": "https://www.datos.gov.co/resource/7tuu-upb2.json",
        "where": "nombre_1 like '%BOGOT%'",
        "campos": "nombre_comisaria,direcci_n_comisara,telefono_de_contacto,horario_de_atenci_n,latitud_de_ubicaci_n_de_la,longitud_de_ubicaci_n_de",
    },
    "centros_conciliacion": {
        "url": "https://www.datos.gov.co/resource/7p9a-zd9k.json",
        "where": "upper(ciudad) like '%BOGOT%'",
        "campos": "nombre,direcci_n_centro,tel_fono_centro,correo_centro,clase_centro",
    },
    "casas_justicia": {
        "url": "https://www.datos.gov.co/resource/bmcc-69wd.json",
        "where": "upper(municipio) like '%BOGOT%'",
        "campos": "casa_de_justicia,direcci_n,numero_fijo,horario_de_atencion",
    },
}

ARCGIS = {
    "inspecciones_policia": {
        "url": "https://mapas.gobiernobogota.gov.co/waserver/rest/services/inspeccionpolicia/MapServer/0/query",
        "campos": ["LOCALIDAD", "NOM_INSPECCION", "DIRECCION", "TELEFONO", "HORARIO"],
    },
    "estaciones_policia": {
        "url": "https://oaiee.scj.gov.co/agc/rest/services/Tematicos_NR/EquipamientoPMSDSCJ/MapServer/23/query",
        "campos": ["EPONOMBRE", "EPODIR_SITIO", "EPOTELEFON", "EPOHORARIO", "EPOLATITUD", "EPOLONGITU"],
    },
}


def _get(url):
    with urllib.request.urlopen(url, timeout=60) as r:
        return json.load(r)


def socrata(cfg):
    q = urllib.parse.urlencode({"$select": cfg["campos"], "$where": cfg["where"], "$limit": 500})
    return [{**f, "fuente": cfg["url"], "fecha_consulta": HOY} for f in _get(cfg["url"] + "?" + q)]


def arcgis(cfg):
    q = urllib.parse.urlencode({"where": "1=1", "outFields": ",".join(cfg["campos"]), "returnGeometry": "false", "f": "json"})
    filas = [f["attributes"] for f in _get(cfg["url"] + "?" + q).get("features", [])]
    return [{**a, "fuente": cfg["url"], "fecha_consulta": HOY} for a in filas]


def main():
    datos = {}
    for nombre, cfg in FUENTES.items():
        datos[nombre] = socrata(cfg)
    for nombre, cfg in ARCGIS.items():
        datos[nombre] = arcgis(cfg)
    os.makedirs(os.path.dirname(SALIDA), exist_ok=True)
    with open(SALIDA, "w", encoding="utf-8") as f:
        json.dump(datos, f, ensure_ascii=False, indent=2)
    for nombre, filas in datos.items():
        print(f"{nombre}: {len(filas)} registros")
    # comprobación: ningún campo de persona en la salida
    texto = json.dumps(datos, ensure_ascii=False).upper()
    assert "NOMBRE_INSPECTOR" not in texto and "EPOCONTACT" not in texto, "campo de persona en la salida"


# Ruta -> directorio que responde "¿a dónde voy?". Propuesta del equipo: validar antes de la demo.
RUTA_A_DIRECTORIO = {
    "alimentos_ordinario": "comisarias_familia",
    "violencia_intrafamiliar": "comisarias_familia",
    "convivencia_inspector": "inspecciones_policia",
    "convivencia_policia_en_sitio": "estaciones_policia",
    "hurto_celular": "estaciones_policia",
    "deuda_declarativa": "centros_conciliacion",
}


def contactos(ruta, datos):
    """Filas del directorio de una ruta, o [] si la ruta no tiene directorio (se remite a una persona)."""
    return datos.get(RUTA_A_DIRECTORIO.get(ruta, ""), [])


if __name__ == "__main__":
    main()
