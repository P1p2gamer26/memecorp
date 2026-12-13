import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import capa_entrenada as ce
from motor import OPCIONES, REMITIR


def test_normalizar_y_fuga():
    assert ce.normalizar("  Mi VECINO   hace ruido ") == "mi vecino hace ruido"
    assert ce.normalizar("Comisaría") == "comisaria"
    entreno = [("Mi vecino hace RUIDO", "a"), ("otro caso", "b")]
    limpio, quitados = ce.sin_fuga(entreno, [("mi vecino hace ruido", "a")])
    assert limpio == [("otro caso", "b")] and quitados == 1


def test_etiqueta():
    assert ce.etiqueta({"ruta": "hurto_celular", "relato": "x"}) == "hurto_celular"
    assert ce.etiqueta({"ruta_esperada": "deuda_ejecutiva", "debe_remitir_persona": "no"}) == "deuda_ejecutiva"
    assert ce.etiqueta({"ruta_esperada": "deuda_ejecutiva", "debe_remitir_persona": "si"}) == "deuda_ejecutiva"  # remitir es otra decisión, no la ruta


def test_congelado_e5_small_clasifica(tmp_path, monkeypatch):
    filas = ce.leer(ce.ENTRENO[0])[:20]
    capa = ce.Congelado("e5-small").entrenar([t for t, _ in filas], [y for _, y in filas])
    monkeypatch.setattr(ce, "SALIDA", str(tmp_path))
    capa.guardar(str(tmp_path))
    ce._capa.clear()
    ruta, prob, top3 = ce.clasificar("me robaron el celular en el bus")
    assert ruta in OPCIONES and 0 <= prob <= 1 and len(top3) == 3
