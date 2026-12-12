#!/usr/bin/env bash
# Publica web/ en la carpeta que sirve el servidor local.
# Lo llama el workflow de GitHub Actions en el runner de este PC.
# Cada despliegue crea una release nueva y cambia el enlace "actual" de forma atómica.
set -euo pipefail

RAIZ="${SITIO_RAIZ:-$HOME/sitios/memecorp}"
ORIGEN="${1:-web}"
SHA="${GITHUB_SHA:-$(git rev-parse HEAD 2>/dev/null || date +%s)}"
ID="$(date +%Y%m%d-%H%M%S)-${SHA:0:7}"

test -f "$ORIGEN/index.html" || { echo "Falta $ORIGEN/index.html"; exit 1; }

# Un enlace simbólico dentro de web/ haría que el sitio sirviera archivos del PC
# fuera del repo. Se rechaza el despliegue si aparece alguno.
if find "$ORIGEN" -type l | grep -q .; then
  echo "Error: $ORIGEN contiene enlaces simbólicos; no se despliega."
  exit 1
fi

mkdir -p "$RAIZ/releases"
DESTINO="$RAIZ/releases/$ID"
cp -r "$ORIGEN" "$DESTINO"

ln -sfn "$DESTINO" "$RAIZ/actual.tmp"
mv -T "$RAIZ/actual.tmp" "$RAIZ/actual"
echo "Publicado: $DESTINO"

# Conservar solo las últimas 5 releases.
ls -1dt "$RAIZ"/releases/*/ 2>/dev/null | tail -n +6 | xargs -r rm -rf
