"""Pruebas sin red: backends simulados. Uso: python test_motor.py"""
import os

import motor
from motor import REMITIR, UMBRAL, hay_riesgo, orientar

def backend_que_responde(ruta, confianza):
    return lambda relato: {"ruta": ruta, "confianza": confianza, "motivo": "simulado"}

def backend_roto(relato):
    raise RuntimeError("sin red")

def test_123_con_tildes():
    assert hay_riesgo("Mi esposo me AMENAZÓ con un cuchillo")
    assert not hay_riesgo("no me han pagado el arriendo")

def test_ruta_con_confianza_alta_responde():
    out = orientar("no me paga la cuota", backend_que_responde("alimentos_ordinario", UMBRAL))
    assert out["ruta"] == "alimentos_ordinario"
    assert out["autoridad"] and out["norma"]

def test_confianza_baja_remite():
    out = orientar("algo", backend_que_responde("hurto_celular", UMBRAL - 1))
    assert out["ruta"] == REMITIR and out["autoridad"] is None

def test_ruta_fuera_de_la_tabla_remite():
    out = orientar("algo", backend_que_responde("inventada", 99))
    assert out["ruta"] == REMITIR

def test_error_del_modelo_remite_sin_inventar():
    out = orientar("algo", backend_roto)
    assert out["ruta"] == REMITIR and "sin red" in out["motivo"]

def test_123_no_bloquea_la_orientacion():
    out = orientar("me van a matar", backend_que_responde("violencia_intrafamiliar", 90))
    assert out["alerta_123"] and out["ruta"] == "violencia_intrafamiliar"

def test_parseo_quita_razonamiento():
    class R:
        def __enter__(self): return self
        def __exit__(self, *a): return False
        def read(self): return b""
    textos = '<think>veamos {x}</think>{"ruta": "hurto_celular", "confianza": 88, "motivo": "ok"}'
    original = motor.urllib.request.urlopen
    try:
        import io, json
        motor.urllib.request.urlopen = lambda req, timeout: io.BytesIO(
            json.dumps({"choices": [{"message": {"content": textos}}]}).encode())
        os.environ["HF_TOKEN"] = "prueba-sin-valor-real"
        r = motor.llamar_hf("relato")
        assert r["ruta"] == "hurto_celular" and r["confianza"] == 88
    finally:
        motor.urllib.request.urlopen = original
        os.environ.pop("HF_TOKEN", None)

def test_rag_recupera_seccion_correcta():
    assert any("## 2. Arriendo" in t for t in motor.recuperar("mi casero me quiere sacar del apartamento", k=2))
    assert any("## 5. Deuda" in t for t in motor.recuperar("un cobrador me llama todos los días", k=2))

def test_opciones_letras_y_remitir_al_final():
    assert len(motor.LETRAS) == len(motor.OPCIONES)
    assert motor.OPCIONES[-1] == REMITIR

def test_mensajes_locales_llevan_letras_y_contexto():
    contenido = motor.mensajes_locales("me robaron el celular")[0]["content"]
    assert f"J) {REMITIR}" in contenido and "Contexto:" in contenido

def test_contactos_solo_si_hay_ruta():
    con = orientar("no me paga la cuota", backend_que_responde("alimentos_ordinario", 90))
    sin = orientar("algo", backend_que_responde("alimentos_ordinario", 10))
    assert sin["contactos"] == []
    if os.path.exists(os.path.join(os.path.dirname(motor.__file__), "datos", "directorios.json")):
        assert 1 <= len(con["contactos"]) <= 3 and "fuente" in con["contactos"][0]

if __name__ == "__main__":
    for nombre, fn in list(globals().items()):
        if nombre.startswith("test_"):
            fn()
            print("ok", nombre)
    print("todas las pruebas pasaron")
