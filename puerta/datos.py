"""Agente 2 · directorio de comisarías de familia desde datos.gov.co (API Socrata, sin token).

Cada resultado lleva su fuente y la fecha de consulta, como pide el plan.
"""
import datetime
import json
import urllib.parse
import urllib.request

FUENTE = "https://www.datos.gov.co/resource/7tuu-upb2.json"  # Caracterización de comisarías de familia
CAMPOS = "nombre_comisaria,direcci_n_comisara,telefono_de_contacto,horario_de_atenci_n,latitud_de_ubicaci_n_de_la,longitud_de_ubicaci_n_de"

def comisarias_bogota(filtro=None):
    """Lista comisarías de Bogotá. filtro: texto para buscar en el nombre (p. ej. 'USAQUEN')."""
    where = "nombre_1 like '%BOGOT%'"
    if filtro:
        where += f" AND upper(nombre_comisaria) like '%{filtro.upper().replace(chr(39), '')}%'"
    url = FUENTE + "?" + urllib.parse.urlencode({"$select": CAMPOS, "$where": where, "$limit": 200})
    with urllib.request.urlopen(url, timeout=30) as r:
        filas = json.load(r)
    fecha = datetime.date.today().isoformat()
    return [{**f, "fuente": FUENTE, "fecha_consulta": fecha} for f in filas]

if __name__ == "__main__":
    for c in comisarias_bogota():
        print(c.get("nombre_comisaria"), "|", c.get("direcci_n_comisara"), "|", c.get("telefono_de_contacto"))
