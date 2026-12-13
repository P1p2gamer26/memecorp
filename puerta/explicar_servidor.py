"""Reescribe el texto «Por qué» con un modelo local (Qwen3-0.6B).

Solo recibe datos ya decididos por las reglas (ruta, autoridad, explicación fija)
y devuelve una versión en lenguaje sencillo. Si el modelo inventa un número
que no estaba en los datos, o tarda demasiado, devuelve None y el front muestra el texto fijo.

Uso: .venv/bin/python explicar_servidor.py   (escucha en 127.0.0.1:8090)
"""
import json
import os
import re
from http.server import BaseHTTPRequestHandler, HTTPServer

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

RUTA_MODELO = os.environ.get("MODELO_QWEN3", os.path.join(os.path.dirname(__file__), "modelos", "Qwen3-0.6B"))
PUERTO = int(os.environ.get("PUERTO_EXPLICAR", "8090"))
MAX_TEXTO = 400

tok = AutoTokenizer.from_pretrained(RUTA_MODELO)
modelo = AutoModelForCausalLM.from_pretrained(RUTA_MODELO, dtype=torch.bfloat16).eval()

SISTEMA = (
    "Reescribes un texto para una persona en Colombia que no sabe de trámites. "
    "Usa solo los datos que te doy. No agregues números, plazos, normas, teléfonos ni nombres. "
    "Responde en 2 frases cortas, en español, sin listas."
)


def explicar(ruta, autoridad, porque):
    datos = f"Autoridad: {autoridad}\nExplicación base: {porque}"
    mensajes = [{"role": "system", "content": SISTEMA}, {"role": "user", "content": datos}]
    entrada = tok.apply_chat_template(mensajes, tokenize=False, add_generation_prompt=True, enable_thinking=False)
    x = tok(entrada, return_tensors="pt")
    with torch.no_grad():
        salida = modelo.generate(**x, max_new_tokens=120, do_sample=False)
    texto = tok.decode(salida[0][x["input_ids"].shape[1]:], skip_special_tokens=True).strip()
    # Sin números nuevos: si aparece alguno que no estaba en los datos, se descarta.
    numeros_base = set(re.findall(r"\d+", datos))
    if any(n not in numeros_base for n in re.findall(r"\d+", texto)):
        return None
    if not texto or len(texto) > MAX_TEXTO:
        return None
    return texto


class Manejador(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/explicar":
            self.send_error(404)
            return
        try:
            n = int(self.headers.get("Content-Length", "0"))
            d = json.loads(self.rfile.read(min(n, 4096)) or b"{}")
            texto = explicar(str(d.get("ruta", ""))[:60], str(d.get("autoridad", ""))[:200], str(d.get("porque", ""))[:600])
        except Exception:
            texto = None
        cuerpo = json.dumps({"porque": texto}, ensure_ascii=False).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(cuerpo)))
        self.end_headers()
        self.wfile.write(cuerpo)

    def log_message(self, *_):
        pass


if __name__ == "__main__":
    HTTPServer(("127.0.0.1", PUERTO), Manejador).serve_forever()
