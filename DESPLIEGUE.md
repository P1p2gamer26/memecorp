# Despliegue · main se publica desde este PC

Cada push a `main` ejecuta el workflow [deploy.yml](.github/workflows/deploy.yml). Un **runner de GitHub Actions** instalado en este PC lo corre aquí mismo. Así el PC es un proceso más de CI/CD, y lo que se agregue después (motores, jobs pesados) corre en el mismo lugar.

## Piezas

| Pieza | Dónde | Qué hace |
|---|---|---|
| Runner `memecorp-pc` | `~/actions-runner` (servicio de usuario) | Recibe los jobs de `main` desde GitHub |
| [deploy/desplegar.sh](deploy/desplegar.sh) | repo | Copia `web/` a una release nueva y cambia el enlace `actual` |
| Sitio local | `~/sitios/memecorp/actual` | Lo sirve `memecorp-web` en `127.0.0.1:8080` |
| [memecorp-web.service](deploy/systemd/memecorp-web.service) | `~/.config/systemd/user/` | Mantiene el servidor de archivos arriba |

## Instalar en este PC (una sola vez)

1. Servidor del sitio:

   ```bash
   mkdir -p ~/sitios/memecorp
   cp /home/Pipe/Downloads/hackton_GOV/memecorp/deploy/systemd/memecorp-web.service ~/.config/systemd/user/
   systemctl --user daemon-reload
   systemctl --user enable --now memecorp-web.service
   ```

2. Runner. Pide un token de registro en **Settings > Actions > Runners > New self-hosted runner** (o con `gh api -X POST repos/P1p2gamer26/memecorp/actions/runners/registration-token --jq .token`) y luego:

   ```bash
   cd ~/actions-runner
   ./config.sh --url https://github.com/P1p2gamer26/memecorp --token TOKEN_AQUI --name memecorp-pc --labels memecorp-pc --unattended
   sudo ./svc.sh install && sudo ./svc.sh start
   ```

   > `svc.sh` necesita `sudo`. Si no hay sudo, usar `./run.sh` en una terminal o un servicio de usuario propio.

## Qué pasa en cada push a main

1. **Verificar:** existe `web/index.html`, con `lang="es"` y `<title>`.
2. **Publicar:** `deploy/desplegar.sh` crea `~/sitios/memecorp/releases/<fecha>-<sha>`, cambia `actual` y guarda las últimas 5.
3. **Comprobar:** el sitio responde en `http://127.0.0.1:8080/`.

## Lo que falta para que sea público

**El PC ya sirve el sitio en local.** Para que salga a internet hay que exponerlo, y hay dos caminos:

- **Redirección de puertos** en el router (o FortiGate) que da la IP pública `201.234.181.226`: puerto externo 80 o 8080 hacia `<IP-local-del-PC>:8080`. Hay que confirmar que esa red lo permite y que la IP no cambia.
- **Túnel (ngrok):** en esta red el túnel falla. El certificado de `tunnel.ngrok.com` lo emite un FortiGate, y el agente de ngrok no lo confía. No se ha tocado ese control de red.

## Notas

- La pestaña Estadísticas de la V2 necesita `CLICKHOUSE_URL` y `CLICKHOUSE_LEE` (solo lectura) en el servicio `memecorp-v2` de Render (ver [SECRETOS.md](SECRETOS.md)). Sin ellas la vista dice «no disponible» y el resto funciona.
- La V2 se publica con `noindex` a propósito, porque es un prototipo y no un sitio oficial. Lleva Open Graph y canonical (`https://memecorp-v2.onrender.com/`) solo para que el enlace se vea bien al compartirlo.

- El runner solo recibe jobs de `push` a `main` y de ejecución manual. Los PR de forks no corren en este PC.
- El sitio lleva `noindex` mientras sea prototipo.
- El motor de IA (Hugging Face) va por separado. Ver [MODELOS.md](MODELOS.md) y [PLAN_PUERTA.md](PLAN_PUERTA.md).
