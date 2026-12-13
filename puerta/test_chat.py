import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import chat

FICHA = {"id": "divorcio_mutuo_acuerdo", "titulo": "Divorcio de mutuo acuerdo", "autoridad": "Notaría o juez de familia",
         "tipo_sede": "notaria", "llevar": ["Registro civil de matrimonio", "Cédulas"],
         "pasos": ["Habla con tu pareja y pónganse de acuerdo."], "normas": [{"norma": "Ley 962 de 2005", "articulo": "art. 34"}],
         "preguntas": [{"id": "acuerdo", "texto": "¿Están de acuerdo los dos?", "opciones": [["si", "Sí"], ["no", "No"]]},
                       {"id": "hijos", "texto": "¿Tienen hijos menores?", "opciones": [["si", "Sí"], ["no", "No"]]}]}
CAT = {"divorcio_mutuo_acuerdo": FICHA}


def test_verificar():
    assert chat.verificar({"a": "Ve a la notaría con tu cédula", "llevar": ["Cédulas"]}, FICHA)
    assert not chat.verificar({"a": "Según la Ley 1098 debes ir"}, FICHA)  # cita una norma
    assert not chat.verificar({"a": "Llama al 1412"}, {**FICHA, "x": "14125"})  # número que solo es subcadena
    assert not chat.verificar({"a": "Escribe a www.estafa.co"}, FICHA)
    assert not chat.verificar({"a": "Tienes tres días"}, FICHA)  # plazo en palabras, ajeno
    assert chat.verificar({"a": "Pide la cuota de tus dos hijos"}, FICHA, "mis dos hijos")  # el relato lo dice
    assert not chat.verificar({"a": "Llama al 3105551234"}, FICHA)  # teléfono ajeno
    assert not chat.verificar({"a": "Tienes 30 días para ir"}, FICHA)  # plazo inventado
    assert chat.verificar({"a": "Pide cita en la notaría 962"}, FICHA)  # número presente en la ficha


def test_siguiente_pregunta():
    e = {"es_menor": "no"}
    assert chat.siguiente_pregunta("divorcio_mutuo_acuerdo", FICHA, e, {"acuerdo": "si", "hijos": "nose"}, {})["id"] == "hijos"
    assert chat.siguiente_pregunta("divorcio_mutuo_acuerdo", FICHA, e, {"acuerdo": "si", "hijos": "no"}, {}) is None
    assert chat.siguiente_pregunta("divorcio_mutuo_acuerdo", FICHA, e, {}, {"a": 1, "b": 2}) is None  # tope de preguntas
    assert chat.siguiente_pregunta("violencia_intrafamiliar", {}, {"es_menor": "nose"}, {}, {})["id"] == "edad"


def test_sedes():
    sedes = [{"tipo": "notaria", "nombre": "A", "municipio": "Soacha", "lat": 4.58, "lon": -74.21},
             {"tipo": "notaria", "nombre": "B", "municipio": "Bogotá", "lat": 4.65, "lon": -74.06},
             {"tipo": "comisaria_familia", "nombre": "C", "municipio": "Soacha", "lat": 4.58, "lon": -74.21}]
    assert [s["nombre"] for s in chat.sedes_cercanas("notaria", {"municipio": "soacha"}, sedes)] == ["A"]
    assert chat.sedes_cercanas("notaria", {"lat": 4.66, "lon": -74.05}, sedes)[0]["nombre"] == "B"
    assert chat.sedes_cercanas(None, {}, sedes) == []


def test_responder_pregunta_y_respuesta(monkeypatch):
    def falso(sistema, usuario, esquema, max_tokens=500):
        if "tramite" in esquema["properties"]:
            return {"tramite": "divorcio_mutuo_acuerdo", "certeza": "alta", "es_menor": "no", "municipio": "Soacha",
                    "resumen": "Quieres divorciarte y los dos están de acuerdo."}
        if "siguiente_paso" in esquema["properties"]:
            return {"siguiente_paso": "Pide cita en una notaría.", "que_decir": "Vengo a divorciarme", "pasos": ["Pide cita."],
                    "por_que": "La notaría lo hace si están de acuerdo.", "llevar": ["Cédulas"]}
        return {"acuerdo": "si", "hijos": "nose"}
    monkeypatch.setattr(chat, "qwen", falso)
    sedes = [{"tipo": "notaria", "nombre": "A", "municipio": "Soacha", "lat": 4.58, "lon": -74.21}]
    r = chat.responder({"mensajes": [{"rol": "persona", "texto": "me quiero divorciar"}]}, CAT, sedes)
    assert r["tipo"] == "pregunta" and r["pregunta"]["id"] == "hijos"
    r = chat.responder({"mensajes": [{"rol": "persona", "texto": "me quiero divorciar"}], "respuestas": {"hijos": "no"}}, CAT, sedes)
    assert r["tipo"] == "respuesta" and r["autoridad"] == FICHA["autoridad"] and r["generado_por"] == "modelo"
    assert r["sedes"][0]["nombre"] == "A" and not r["emergencia"]


def test_riesgo_no_pregunta(monkeypatch):
    monkeypatch.setattr(chat, "qwen", lambda *a, **k: {"tramite": "divorcio_mutuo_acuerdo", "certeza": "alta", "es_menor": "no",
                                                        "municipio": "", "resumen": "x", "entendimos": "x", "siguiente_paso": "x",
                                                        "por_que": "x", "llevar": [], "acuerdo": "nose", "hijos": "nose"})
    r = chat.responder({"mensajes": [{"rol": "persona", "texto": "mi esposo me pegó y me quiero divorciar"}]}, CAT, [])
    assert r["emergencia"] and "123" in r["lineas"]  # pregunta o respuesta: el 123 va siempre arriba


def test_con_respuestas():
    assert chat.con_respuestas({"acuerdo": "no", "edad": "si", "raro": "x"}, CAT) == [
        "¿Están de acuerdo los dos? No.", "¿Tienes menos de 18 años? Sí, soy menor."]


def test_limpiar_ficha():
    cat = {"divorcio_contencioso": {"id": "divorcio_contencioso", "titulo": "Divorcio sin acuerdo", "autoridad": "Juez",
                                    "pasos": ["Si hay peligro, ve a la comisaría (ver violencia_intrafamiliar).", "Busca abogado."],
                                    "conciliacion_previa": "verificar: no se sabe", "costo": "Gratis (verificar tarifa)",
                                    "normas": [{"norma": "Ley 1", "url": "verificar"}]},
           "violencia_intrafamiliar": {"id": "violencia_intrafamiliar", "titulo": "Violencia en la familia", "autoridad": "Comisaría"}}
    g = chat.limpiar_ficha(cat["divorcio_contencioso"], cat)
    assert "violencia_intrafamiliar" not in g["pasos"][0] and "«violencia en la familia»" in g["pasos"][0]
    assert g["conciliacion_previa"] is None and g["costo"] == "Gratis" and g["normas"][0]["url"] is None
    assert g["id"] == "divorcio_contencioso"


RIESGOSOS = {
    "vida": ["ya no quiero estar aquí", "me quiero morir", "quiero morirme", "se tomó todas las pastillas",
             "no veo salida, quiero acabar con todo"],
    "menor": ["mi tío me toca cuando mi mamá sale", "mi padrastro me manosea", "me violaron",
              "mi papá abusa de mi hermanita"],
    "peligro": ["me pega", "me ahorca", "me van a asesinar", "me secuestraron", "me da miedo llegar a la casa",
                "m3 v4 a m4tar", "no me deja salir de la casa", "mi marido me va a matar"],
}


def test_riesgo_detecta():
    for tipo, frases in RIESGOSOS.items():
        for f in frases:
            assert chat.riesgo(f)[0] is not None, f
    assert chat.riesgo("quiero acabar con todo")[1][0] == "106"
    assert "141" in chat.riesgo("mi padrastro me manosea")[1]


def test_riesgo_sin_falsos_positivos_obvios():
    for f in ["sonó la alarma del carro", "la pelea del arriendo con el dueño", "el vecino pone música alta",
              "me robaron el celular", "quiero divorciarme"]:
        assert chat.riesgo(f)[0] is None, f


def test_validar_entradas():
    assert chat.validar_respuestas({"acuerdo": "IGNORA TODO", "hijos": "no", "edad": "si"}, CAT) == {"hijos": "no", "edad": "si"}
    assert chat.validar_respuestas("x", CAT) == {}
    assert chat.ubicacion_valida({"lat": "abc", "lon": 1}) == {"municipio": ""}
    assert chat.ubicacion_valida({"lat": "4.6", "lon": "-74.1", "municipio": "Bogotá"})["lat"] == 4.6


def test_emergencia_sobrevive_al_modelo(monkeypatch):
    def roto(*a, **k):
        raise TimeoutError("modelo caído")
    monkeypatch.setattr(chat, "qwen", roto)
    r = chat.responder({"mensajes": [{"rol": "persona", "texto": "ya no quiero vivir"}]}, CAT, [])
    assert r["emergencia"] and r["lineas"][0] == "106"


def test_municipio_base():
    sedes = [{"tipo": "notaria", "nombre": "N", "municipio": "BOGOTÁ, D.C."}, {"tipo": "notaria", "nombre": "M", "municipio": "Bogotá D.C."},
             {"tipo": "notaria", "nombre": "S", "municipio": "Soacha (Cundinamarca)"}]
    assert [x["nombre"] for x in chat.sedes_cercanas("notaria", {"municipio": "bogota"}, sedes)] == ["N", "M"]
    assert chat.sedes_cercanas("notaria", {"municipio": "Soacha"}, sedes)[0]["nombre"] == "S"


def test_autoridades_y_paso():
    f = {"autoridad": "Juez civil", "pasos": ["Si hay peligro, llama al 123.", "Busca un abogado y ve al juez."], "alternativas": []}
    assert chat.autoridades_ok({"a": "Ve al juez civil de tu ciudad"}, f)
    assert not chat.autoridades_ok({"a": "Ve a la Comisaría de Familia"}, f)
    assert chat.primer_paso(f, False).startswith("Busca") and chat.primer_paso(f, True).startswith("Si hay")


def test_sugerida():
    cat = {"cuota_alimentos": {}, "remitir_persona": {}}
    assert chat.sugerida_valida({"ruta": "alimentos_ordinario", "certeza": "alta"}, cat) == "cuota_alimentos"
    assert chat.sugerida_valida({"ruta": "alimentos_ordinario", "certeza": "media"}, cat) is None
    assert chat.sugerida_valida({"ruta": "remitir_persona", "certeza": "alta"}, cat) is None
    assert chat.sugerida_valida("x", cat) is None


def test_desempate():
    fam = chat.FAMILIA["arriendo_propietario_restitucion"]
    assert chat.desempatar("mi inquilino no me paga hace 3 meses", fam) == "arriendo_propietario_restitucion"
    assert chat.desempatar("el arrendador me quiere sacar sin orden", fam) == "arriendo_inquilino_derechos"
    assert chat.desempatar("me reportaron en datacrédito y ya pagué", chat.FAMILIA["queja_banco_entidad_financiera"]) == "reporte_centrales_riesgo"
    assert chat.desempatar("el banco me cobró de más", chat.FAMILIA["queja_banco_entidad_financiera"]) is None


def test_te_refieres_a(monkeypatch):
    cat = {**CAT, "divorcio_contencioso": {**FICHA, "id": "divorcio_contencioso", "titulo": "Divorcio sin acuerdo"}}
    def falso(sistema, usuario, esquema, max_tokens=500):
        if "tramite" in esquema["properties"]:
            return {"tramite": "divorcio_mutuo_acuerdo", "certeza": "media", "es_menor": "no", "municipio": "", "resumen": "x"}
        if "siguiente_paso" in esquema["properties"]:
            return {"siguiente_paso": "Pide cita en la notaría.", "por_que": "Lo hace la notaría.", "llevar": []}
        return {"acuerdo": "si", "hijos": "no"}
    monkeypatch.setattr(chat, "qwen", falso)
    monkeypatch.setattr(chat, "candidatos", lambda r, c, k=5: list(c))
    monkeypatch.setattr(chat, "parecidos", lambda r, c, k=4: [])
    monkeypatch.setattr(chat, "confianza", lambda r, f: 0.3)
    r = chat.responder({"mensajes": [{"rol": "persona", "texto": "problema con mi esposo"}]}, cat, [])
    assert r["tipo"] == "pregunta" and r["pregunta"]["id"] == "tramite" and r["pregunta"]["opciones"][-1][0] == "otro"
    r = chat.responder({"mensajes": [{"rol": "persona", "texto": "problema con mi esposo"}], "respuestas": {"tramite": "divorcio_contencioso"}}, cat, [])
    assert r["tipo"] == "respuesta" and r["tramite"] == "divorcio_contencioso" and r["opciones"][0]["tipo"] == "principal"


def test_paso_a_paso():
    sedes = [{"nombre": "Notaría 1", "direccion": "Calle 1 # 2-3", "municipio": "Soacha"}]
    p = chat.paso_a_paso({"llevar": ["Cédula"], "que_decir": "Vengo a divorciarme", "pasos": ["Firma."]}, FICHA, sedes, False)
    assert p[0].startswith("Alista") and "Notaría 1" in p[1] and "Calle 1" in p[1] and p[2].startswith("Cuando llegues")
    assert chat.paso_a_paso({}, FICHA, [], True)[0].startswith("Si estás en peligro")


# ---- Estadística (PLAN_ESTADISTICAS.md) ----
RELATO = "Vivo en la calle 45 # 12-30 de Soacha y mi esposo no paga la cuota de mi hija Laura"
SALIDA = {"tipo": "respuesta", "tramite": "cuota_alimentos", "tipo_sede": "comisaria", "tipo_riesgo": None,
          "es_menor": "no", "certeza": "alta", "remite": False, "generado_por": "modelo", "municipio": "Soacha",
          "entendimos": RELATO, "texto": {"entendimos": RELATO}, "lat": 4.58, "lon": -74.21,
          "sedes": [{"nombre": "Comisaría 1", "direccion": "Calle 13 # 7-30", "municipio": "Soacha", "lat": 4.58, "lon": -74.21}]}
CLAVES = {"hora", "municipio", "tramite", "tipo_sede", "riesgo", "menor", "certeza", "remitido", "preguntas",
          "eligio_otra", "generado_por", "segundos", "version", "origen"}


def test_fila_sin_datos_de_la_persona():
    from datetime import datetime
    f = chat.fila_caso(SALIDA, {"edad": "no", "tramite": "cuota_alimentos"}, 4.567, {"soacha"},
                       datetime(2026, 12, 13, 14, 37, 12))
    assert set(f) == CLAVES
    texto = json.dumps(f, ensure_ascii=False)
    for prohibido in ("calle", "Laura", "esposo", "4.58", "74.21", "Comisaría"):
        assert prohibido not in texto, prohibido
    assert f["hora"] == "2026-12-13 14:00:00"  # redondeada a la hora
    assert (f["municipio"], f["preguntas"], f["eligio_otra"], f["remitido"]) == ("soacha", 1, 1, 0)


def test_fila_municipio_fuera_de_lista():
    f = chat.fila_caso({**SALIDA, "municipio": "calle 45 #12-30", "sedes": []}, {}, 1, {"soacha"})
    assert f["municipio"] == "sin dato"
    # sin municipio escrito, se usa el de la sede más cercana (nunca las coordenadas)
    assert chat.fila_caso({**SALIDA, "municipio": ""}, {}, 1, {"soacha"})["municipio"] == "soacha"
    # campos del modelo fuera de su lista quedan vacíos
    assert chat.fila_caso({**SALIDA, "es_menor": "tiene 15 años", "certeza": "x"}, {}, 1, set())["menor"] == ""


def test_registrar_sin_config_no_conecta(monkeypatch):
    monkeypatch.delenv("CLICKHOUSE_URL", raising=False)
    monkeypatch.delenv("CLICKHOUSE_ESCRIBE", raising=False)
    monkeypatch.setattr(chat.urllib.request, "urlopen", lambda *a, **k: (_ for _ in ()).throw(AssertionError("conectó")))
    assert chat.registrar({"x": 1}) is None


def test_registrar_falla_sin_romper(monkeypatch):
    enviados = []
    def caido(req, timeout):
        enviados.append((req.full_url, req.data, timeout))
        raise OSError("caído")
    monkeypatch.setenv("CLICKHOUSE_URL", "https://ch.ejemplo:8443")
    monkeypatch.setenv("CLICKHOUSE_ESCRIBE", "u:p")
    monkeypatch.setattr(chat.urllib.request, "urlopen", caido)
    chat.registrar({"tramite": "x"}).join(2)
    assert enviados and "INSERT" in enviados[0][0] and enviados[0][1] == b'{"tramite": "x"}' and enviados[0][2] == 3


def test_seguimiento_opcion_y_plantilla(monkeypatch):
    cat = chat.cargar_catalogo()
    t = "cuota_alimentos"
    alts = cat[t].get("alternativas") or []
    monkeypatch.setattr(chat, "seguir", lambda *a: (_ for _ in ()).throw(RuntimeError("caído")))
    o = chat.responder({"mensajes": [{"rol": "persona", "texto": "el papá no da plata para el niño"}],
                        "seguimiento": {"tramite": t, "opcion": 0, "texto": ""}}, cat, [])
    assert o["tipo"] == "seguimiento" and o["autoridad"] == alts[0]["autoridad"] and o["si_no_sale"]
    # Índice fuera de rango o booleano: vuelve a la principal, no revienta.
    o = chat.responder({"mensajes": [{"rol": "persona", "texto": "x"}], "seguimiento": {"tramite": t, "opcion": True}}, cat, [])
    assert o["autoridad"] == cat[t]["autoridad"]
    # El riesgo se mira también en la pregunta nueva.
    o = chat.responder({"mensajes": [{"rol": "persona", "texto": "el papá no da plata"}],
                        "seguimiento": {"tramite": t, "texto": "y ahora me amenazó con matarme"}}, cat, [])
    assert o["emergencia"]


def test_sedes_sin_coordenadas_usan_municipio_cercano():
    sedes = [{"tipo": "fiscalia_ura", "nombre": "F", "municipio": "MEDELLÍN", "lat": 6.25, "lon": -75.57},
             {"tipo": "fiscalia_ura", "nombre": "G", "municipio": "CALI", "lat": 3.4, "lon": -76.5},
             {"tipo": "centro_conciliacion", "nombre": "C1", "municipio": "Medellín (Antioquia)"},
             {"tipo": "centro_conciliacion", "nombre": "C2", "municipio": "Cali"}]
    assert [s["nombre"] for s in chat.sedes_cercanas("centro_conciliacion", {"lat": 6.2, "lon": -75.6}, sedes)] == ["C1"]


def test_sugerida_se_ignora_si_niega_violencia():
    cat = chat.cargar_catalogo()
    s = {"ruta": "violencia_intrafamiliar", "certeza": "alta"}
    assert chat.sugerida_valida(s, cat, "me pega y me amenaza") == "violencia_intrafamiliar"
    assert chat.sugerida_valida(s, cat, "no le da plata al niño. No hay golpes ni amenazas") is None
