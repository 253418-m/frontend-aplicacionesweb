# CMS Admin

Interfaz privada React + Vite para administrar el portafolio, el blog y la landing del producto. Consume las API de sesión, proyectos, documentos, plantillas, revisión y entrega del Core.

## Desarrollo local

Define `$ApiRoot` y `$FrontendRoot` como las rutas a los dos checkouts. Inicia el backend desde otra terminal.

```powershell
cd (Join-Path $ApiRoot 'cms-api')
.\.venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --reload
```

Después inicia el frontend.

```powershell
cd (Join-Path $FrontendRoot 'cms-admin')
Copy-Item .env.example .env
npm ci
npm run dev
```

Vite muestra la URL local, normalmente `http://localhost:5173`. El login está en `/login`; `/dashboard`, las rutas de `/contenido` y las rutas de `/plantillas` requieren una sesión validada. `VITE_API_BASE_URL` indica el origen del backend (ejemplo: `http://127.0.0.1:8000`). Es configuración pública del build, nunca un lugar para secretos. Las variables reales del entorno o un `.env` local del frontend pueden cambiarla. El backend permite por defecto los orígenes `http://localhost:5173` y `http://127.0.0.1:5173` mediante `CORS_ALLOWED_ORIGINS`.

## Sesión y seguridad

El formulario envía username y password por JSON a `POST /api/v1/auth/login`; guarda únicamente `access_token` en `sessionStorage` con la clave `cms_access_token`. No persiste la contraseña. Antes de mostrar rutas privadas, valida el JWT mediante `GET /api/v1/auth/me`. Cada petición protegida lleva `Authorization: Bearer`; un 401 limpia la sesión y redirige a Login. Cerrar sesión borra el token localmente: no existe endpoint de logout ni refresh token en el backend. El JWT vence aproximadamente a los 30 minutos.

`sessionStorage` permite recargar la pestaña, pero sigue siendo accesible a JavaScript. Una fase de despliegue con requisitos de seguridad mayores podría evaluar cookies HttpOnly. Las rutas del frontend no sustituyen la autorización JWT del backend. No hay registro público ni enlace al administrador en el sitio Quarto.

## Vistas disponibles

**Sitios** enumera los destinos administrados. En **Contenido → Nuevo proyecto**, selecciona una plantilla POST, completa la ficha en el editor y agrega la portada desde Multimedia. Usa el flujo editorial habitual para revisar, publicar y archivar. En la configuración de la landing profesional, **Proyectos del portafolio** permite seleccionar y ordenar hasta tres proyectos con entrega activa.

| Ruta | Datos |
| --- | --- |
| `/login` | Inicio de sesión administrativo |
| `/dashboard` | Resumen y actividad editorial del proyecto seleccionado |
| `/proyectos` | Catálogo de proyectos y acceso a sus contenidos |
| `/contenido` | Documentos filtrables por proyecto, estado y tipo |
| `/contenido/nuevo` | Crear un borrador con plantilla compatible y metadatos dinámicos |
| `/contenido/:documentId` | Consultar contenido, revisión, entrega y acciones autorizadas |
| `/contenido/:documentId/editar` | Editar bloques y metadatos según el estado y la plantilla congelada |
| `/plantillas` | Lista y filtros de Templates POST/LANDING |
| `/plantillas/nueva` | Crear una Template y sus campos adicionales |
| `/plantillas/:templateId` | Consultar el detalle y confirmar el retiro o la eliminación |
| `/plantillas/:templateId/editar` | Editar nombre, predeterminada, campos y estructura |
| `/revisiones` | Consultar solicitudes y dictámenes editoriales |
| `/publicaciones` | Seguir compilaciones, entregas y retiradas |

El selector global conserva el proyecto en `?project=`. El listado combina los filtros `site_key`, `status` y `content_type`. Los proyectos de landing usan su ruta fija y enlazan al documento existente cuando ya está creado. El slug de un POST se sugiere a partir del título y debe cumplir `^[a-z0-9]+(?:-[a-z0-9]+)*$`. Los metadatos se muestran como texto, entero, casilla o fecha. El Core valida los campos obligatorios al publicar.

El lienzo conserva los identificadores y orden de los bloques, incluyendo Markdown heredado. Los cambios en BORRADOR se guardan automáticamente con `If-Match`. Deshacer y rehacer se limitan al lienzo desde el último guardado. Ante un fallo de red, el editor abierto conserva los cambios y permite reintentar. Guardar cambios en EN_REVISION requiere confirmación y puede devolver el documento a BORRADOR. Los POST publicados son inmutables. Las LANDING publicadas admiten cambios cuando lo permite `frozen_template`. ARCHIVADO es terminal.

Las acciones idempotentes conservan en la sesión de la pestaña la clave y la huella de la solicitud. Un reintento incierto repite ambos valores. Una publicación, edición publicada o retirada puede quedar pendiente después de la aceptación editorial. Publicaciones consulta el estado de cada operación. Las métricas de audiencia quedan pendientes.

Activa la vista previa del editor según [la guía del servicio](https://github.com/253418-m/api-aplicacionesweb/blob/main/live-preview/README.md).

Audiencia pública presenta datos de navegación por proyecto, documento y periodo UTC. El resumen editorial y Publicaciones mantienen sus propios estados. Configura el servicio externo para habilitar los [informes de audiencia](https://github.com/253418-m/api-aplicacionesweb/blob/main/metrics-navigation/README.md).

## Gestión de plantillas

**Plantillas** muestra Artículos (`POST`) y Páginas (`LANDING`), con filtros y enlaces al detalle. La primera plantilla activa debe ser predeterminada. Activar otra como predeterminada desmarca la anterior en la misma operación.

El contrato de metadatos requiere al menos un campo y se define con controles para `field_key`, `expected_type` e `is_required`. Los identificadores deben ser únicos. La estructura se puede seleccionar con controles visuales y ajustar en modo avanzado mediante un objeto JSON. `target_type` y `allow_published_edit` quedan fijados al crear. Antes de cambiar la plantilla de un documento, el editor indica qué valores de metadatos se descartarían.

La confirmación de retiro permite elegir una plantilla de reemplazo compatible o delegar la selección al Core. Los borradores se pueden reasignar y las publicaciones conservan su plantilla congelada. El Core protege la última plantilla activa y conserva las referencias históricas.

## Verificación y build

```powershell
npm run lint
npm test -- --run
npm run build
```

El build se crea en `cms-admin/dist/`, ignorado por Git. La entrega pública se prepara aparte mediante el [generador estático](https://github.com/253418-m/api-aplicacionesweb/blob/main/static-sites-generator/README.md).
