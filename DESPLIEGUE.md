# Despliegue · cómo sale la rama main a internet

Cada cambio que entra a `main` se publica solo, con GitHub Actions, en **GitHub Pages**. No hace falta dominio ni IP fija, y no depende de que este PC esté encendido.

La URL queda en esta forma (la confirma el propio workflow al terminar):

```
https://p1p2gamer26.github.io/memecorp/
```

Esa dirección sirve como enlace temporal hasta tener dominio.

## Qué hace el workflow

Archivo: [.github/workflows/deploy.yml](.github/workflows/deploy.yml)

1. **Verificar:** comprueba que exista `web/index.html` y que tenga idioma y título.
2. **Publicar:** sube la carpeta `web/` a GitHub Pages.

Se dispara con cada `push` a `main` y también a mano desde la pestaña **Actions**.

## Pasos de una sola vez (hacerlos en el repo de GitHub)

1. Entrar a **Settings > Pages**.
2. En **Build and deployment > Source**, elegir **GitHub Actions**.
3. Hacer un push a `main` (o correr el workflow a mano en **Actions > Desplegar a GitHub Pages > Run workflow**).

Después de eso, todo lo que llegue a `main` se publica solo.

## Dónde poner el front del compañero

Por ahora la página vive en `web/`. Cuando el front esté listo, puede reemplazar ese contenido, o cambiar la ruta `path: web` en [deploy.yml](.github/workflows/deploy.yml) para apuntar a otra carpeta que tenga su `index.html`.

## Notas

- El sitio público es un prototipo. Lleva `noindex` para que buscadores no lo indexen mientras no sea la versión final.
- El motor de IA (Hugging Face) va por separado. Ver [MODELOS.md](MODELOS.md) y [PLAN_PUERTA.md](PLAN_PUERTA.md).
- La IP de este PC no se usa para publicar: tener un servidor en casa exige abrir puertos del router y la IP puede cambiar. Pages evita eso.
