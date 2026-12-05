# Frontend Aplicaciones Web

CMS Admin React y fuentes Quarto de MIGUELBLOG · ITIID. El sitio generado por la API reúne el portafolio en `/`, el blog en `/posts/`, los proyectos en `/proyectos/` y el producto en `/cms/`.

```mermaid
flowchart LR
    User["Editor"] --> Admin["CMS Admin React"]
    Admin -->|API y WSS| Backend["API Aplicaciones Web"]
    Sources["Fuentes Quarto y recursos"] -->|inventario SHA-256| Backend
    Backend --> Release["Artefacto público Quarto"]
    Release --> Public["Portafolio, blog, proyectos y producto"]
```

## Instalación y pruebas

Con Node 22.12 o posterior, ejecuta desde `cms-admin/` los siguientes comandos. Configura `VITE_API_BASE_URL` en el entorno del frontend y opcionalmente `VITE_PUBLIC_SITE_BASE_URL` para enlaces hacia el sitio publicado.

```bash
cd cms-admin
npm ci
npm run lint
npm test -- --run
npm run build
npm run dev
```

`quarto render` en la raíz verifica las fuentes estáticas. La configuración de Quarto del generador fija la navegación pública y agrega la configuración por entorno. El sitio completo con archivos multimedia, navegación, destacados y contenido editorial requiere la entrega del [backend](https://github.com/253418-m/api-aplicacionesweb). Sus comandos `seed_landings` permiten empezar desde datos base en un entorno nuevo. Para el contenido definitivo se utiliza la migración selectiva documentada en la API. La salida de Quarto y la compilación React son artefactos de cada entorno.

## Entrega

El proyecto Admin de Vercel usa `cms-admin` como raíz y produce `dist/`. La configuración `infra/vercel/admin.output.json` se aplica al empaquetar como Build Output API v3 y conserva el acceso directo a las rutas SPA. El sitio público se empaqueta por separado desde la revisión Quarto verificada en la API. Mantén las credenciales de Vercel en el entorno del operador. [Build Output API v3](https://vercel.com/docs/build-output-api/v3)

`public-sources.lock.json` identifica por SHA-256 los archivos públicos. Tras editar fuentes autorizadas, ejecuta `python scripts/lock_public_sources.py` y registra de nuevo el frontend con el backend. Vincula la revisión devuelta al destino siguiendo el procedimiento de la API. [Procedencia y derechos](PROVENANCE.md)

El código propio se distribuye bajo AGPL-3.0-only. [Licencia](LICENSE) · [Avisos](NOTICE.md)
