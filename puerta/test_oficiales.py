import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import cargar_oficiales as o


def test_policia_fecha_menor_y_dane():
    f = o.FUENTES[1][4]({"codigo_dane": "70001000", "municipio": "Sincelejo (CT)", "departamento": "SUCRE",
                         "fecha_hecho": "14/01/2026", "grupo_etario": "ADOLESCENTES", "n": "3"})
    assert (f["codigo_dane"], f["municipio"], f["tramite"], f["menor"], f["cantidad"]) == ("70001", "sincelejo", "derechos_menor_icbf", "si", 3)
    assert (f["fecha"], f["anio"], f["mes"], f["dia_semana"]) == ("2026-01-14", 2026, 1, 3)  # miércoles
    assert o.FUENTES[1][4]({**{"codigo_dane": "1", "municipio": "x", "departamento": "y", "fecha_hecho": "01/02/2025", "n": "1"},
                            "grupo_etario": "ADULTOS"})["tramite"] == "denuncia_penal"


def test_medicina_legal_dia_y_hora():
    f = o.FUENTES[2][4]({"a_o_del_hecho": "2024", "mes_del_hecho": "Diciembre", "dia_del_hecho": "Sábado",
                         "rango_de_hora_del_hecho_x_3_horas": "(18:00 a 20:59)", "codigo_dane_municipio": "11001",
                         "municipio_del_hecho_dane": "Bogotá, D.C.", "departamento_del_hecho_dane": "Bogotá, D.C.",
                         "grupo_mayor_menor_de_edad": "b) Mayor de Edad (>18 Años)", "n": "7"})
    assert (f["municipio"], f["mes"], f["dia_semana"], f["rango_hora"], f["menor"], f["fecha"]) == ("bogota", 12, 6, "(18:00 a 20:59)", "no", "1970-01-01")


def test_sicaac_mapea_y_deja_otro():
    fila = {"sic_anio": "2025", "sic_codigo_dane": "5001", "sic_ciudad": "MEDELLÍN", "sic_departamento": "ANTIOQUIA",
            "sic_area": "FAMILIA", "sic_nombre_asunto": "OBLIGACIONES FRENTE A LOS HIJOS E INCAPACES",
            "sic_nombre_clasificacion_asunto": "ALIMENTOS", "n": "12.4"}
    f = o.sicaac(fila)
    assert (f["tramite"], f["codigo_dane"], f["cantidad"], f["anio"]) == ("cuota_alimentos", "05001", 12, 2025)
    assert o.sicaac({**fila, "sic_nombre_clasificacion_asunto": "SALARIO", "sic_area": "LABORAL"})["tramite"] == "despido_o_salarios_no_pagados"
    assert o.sicaac({**fila, "sic_nombre_clasificacion_asunto": "DAÑOS", "sic_area": "COMUNITARIO"})["tramite"] == "otro"


def test_sin_datos_de_personas():
    for f in (o.FUENTES[0][4], o.FUENTES[1][4]):
        fila = f({"codigo_dane": "11001000", "municipio": "Bogotá", "departamento": "x", "fecha_hecho": "01/01/2025",
                  "grupo_etario": "MENORES", "n": "1"})
        assert set(fila) == {"fuente", "conjunto", "tramite", "detalle", "codigo_dane", "municipio", "departamento", "anio",
                             "mes", "fecha", "dia_semana", "rango_hora", "menor", "cantidad"}


def test_agrupar_suma_claves_repetidas():
    a = {"municipio": "x", "codigo_dane": "70001", "cantidad": 2}
    out = o.agrupar([a, {**a, "cantidad": 3}, {**a, "municipio": "y", "cantidad": 1}])
    assert sorted((f["municipio"], f["cantidad"]) for f in out) == [("x", 5), ("y", 1)]
