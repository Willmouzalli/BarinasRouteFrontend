# Frontend REST API + Panel de Gestión

Objective: Adaptar el frontend Vite de BarinasRoute a la API REST con JWT y agregar un Panel de Gestión protegido (is_staff) sin depender de `/admin` de Django.
Branch: `feat/rest-api-admin-panel` — Strategy: `ask-on-risk` — Runner: `npm run build` (Vite; sin test framework).

## Specs

- **S1 (Cliente HTTP y Auth JWT)**: Cliente centralizado con base URL desde `VITE_API_URL`. Login `POST /api/auth/login/`, registro `POST /api/auth/registro/`, refresh automático ante 401 `POST /api/auth/refresh/`, perfil `GET/PATCH /api/auth/me/`. Tras login consultar `GET /api/auth/me/` para hidratar usuario, `is_staff` e `is_superuser`. Guardar access/refresh y enviar `Authorization: Bearer <access>` en rutas protegidas. Los listados devuelven arreglos directos (sin `results`/`count`). Manejar 400 (validación DRF `{campo: ["mensaje"]}`), 401 (sesión expirada) y 429 (throttle anónimo 30/min).
- **S2 (Vistas públicas del mapa)**: Migrar rutas legacy: `/api/reportar/` → `POST /api/incidentes/`; `/api/sugerir-lugar/` → `POST /api/puntos-interes/`; `/api/reportes-activos/` → `GET /api/incidentes/`. Mantener consumo de `/api/buscar/`, `/api/paradas-cercanas/`, `/api/recomendar-rutas/`, `/api/lineas/`, `/api/variantes/` y `/api/paradas/`. Categorías de punto de interés: `salud | educacion | comercial | transporte | interes_general`; tipos de incidente: `desvio | tranca | retraso | accidente`.
- **S3 (Ruta protegida y menú)**: Ruta protegida (ej. `/panel`) accesible solo con `is_staff === true`; menú lateral con Incidentes, Puntos de interés, Líneas y Variantes, Paradas y Orden en Ruta, Usuarios y Grupos.
- **S4 (Moderación)**: Incidentes: listar con filtros `estado`, `tipo`, `linea`, `search`; moderar individual `PATCH /api/incidentes/{id}/moderar/` y en lote `POST /api/incidentes/moderar-lote/`. Puntos de interés: filtros `estado`, `categoria`, `search`; moderar individual `PATCH /api/puntos-interes/{id}/moderar/` y lote `POST /api/puntos-interes/moderar-lote/`. Estados: `pendiente | aprobado | rechazado`.
- **S5 (Catálogos)**: Líneas y Variantes: CRUD completo, mostrar también líneas inactivas con `?activo=`; priorizar botón "Desactivar" (`PATCH activo=false`) sobre eliminar (advertir que el borrado cascadea variantes e incidentes). Paradas: CRUD. Orden en ruta: usar `/api/ruta-paradas/` con filtro `?variante=<id>`, crear `{ variante, parada_id, orden, tiempo_desde_inicio_min? }`; duplicado `(variante, orden)` devuelve 400.
- **S6 (Usuarios y Grupos)**: Listar/crear/editar con `/api/usuarios/` y `/api/grupos/`. Mostrar toggle `is_staff` solo si el usuario actual es `is_superuser`. Campos: `username, password, first_name?, last_name?, email?, is_active?, is_staff?, profile{ role, telefono, comunidad_sector }, groups?`. `/api/grupos/` es solo lectura `{id, name}` y se usa para asignar grupos en el usuario.
- **S7 (Verificación y despliegue)**: `npm run build` sin errores. Documentar variables de entorno para Vercel (`VITE_API_URL` con `/api` incluido).

## Tasks

- T1 — Cliente HTTP centralizado (JWT, refresh, errores 400/401/429, listados como arreglos) — inline — status: done — commit: `583a811`
- T2 — Estado de autenticación (login, registro, me, logout, suscripción) y vistas de acceso/perfil — inline — status: done — commits: `583a811`, `550adfe`
- T3 — Router SPA y shell con navegación (soporte `/panel` en Vercel) — inline — status: done — commits: `e659748`, `d88dffc`
- T4 — Migración de vista pública del mapa a la API nueva (S2) — inline — status: done — commit: `5a1abbd`
- T5 — Shell del Panel de Gestión protegido + secciones Incidentes y Puntos de interés (S3, S4) — inline — status: done — commit: `20747c9`
- T6 — Secciones Líneas/Variantes, Paradas/Orden en Ruta, Usuarios/Grupos (S5, S6) — inline — status: done — commit: `e315baf`
- T7 — Estilos del panel/auth y build de Vite (S7) — inline — status: done — commit: `d88dffc`

## Log

### L1 — Solicitud original del usuario

El backend (BarinasRouteBackend) ya fue migrado a una API REST pura con JWT. Contrato completo:

1. Cliente HTTP y Auth (JWT):
   - Configura un cliente centralizado usando la base URL desde variable de entorno (VITE_API_URL).
   - Implementa login (POST /api/auth/login/), registro (POST /api/auth/registro/), refresh automático ante 401 (POST /api/auth/refresh/) y perfil actual (GET/PATCH /api/auth/me/).
   - Tras el login, consulta GET /api/auth/me/ para hidratar usuario, is_staff e is_superuser.
   - Guarda access/refresh y envía Authorization: Bearer <access> en rutas protegidas.
   - Ten en cuenta que los listados devuelven arreglos directos (sin paginación results/count).
2. Migrar rutas legacy en las vistas públicas del mapa:
   - Reemplaza /api/reportar/ -> POST /api/incidentes/
   - Reemplaza /api/sugerir-lugar/ -> POST /api/puntos-interes/
   - Reemplaza /api/reportes-activos/ -> GET /api/incidentes/
   - Mantén el consumo de /api/buscar/, /api/paradas-cercanas/, /api/recomendar-rutas/, /api/lineas/, /api/variantes/ y /api/paradas/.
   - Maneja errores 400 (validación DRF), 401 (sesión expirada) y 429 (throttle en envíos anónimos).
3. Panel de Gestión protegido (solo usuarios con is_staff === true):
   - Crea una ruta protegida (ej. /panel o /admin-panel) con menú lateral para:
     * Incidentes: listar con filtros (estado, tipo, linea, search), moderar individual (PATCH .../moderar/) y en lote (POST .../moderar-lote/).
     * Puntos de interés: listar con filtros (estado, categoria, search), moderar individual y en lote.
     * Líneas y Variantes: CRUD completo, mostrando también líneas inactivas (?activo=). Priorizar botón "Desactivar" (PATCH activo=false) sobre eliminar.
     * Paradas y Orden en Ruta: CRUD de paradas y asignación ordenada en cada variante usando /api/ruta-paradas/.
     * Usuarios y Grupos: listar/crear/editar con /api/usuarios/ y /api/grupos/ (solo mostrar toggle de is_staff si el usuario actual es is_superuser).
4. Verificación:
   - Asegura que el build de Vite pase sin errores y dime qué variables de entorno debo configurar en Vercel.

Contrato API resumido (fuente: BarinasRouteBackend `config/urls.py`, `core/serializers.py`, `core/api_views.py`, `accounts/api_views.py`, `core/public_views.py` verificado 2026-12-21):
- Auth: registro/login/refresh/me con payloads y respuestas según contrato.
- Catálogos CRUD staff: lineas, variantes, paradas, ruta-paradas (staff en lectura también).
- Participación: puntos-interes e incidentes con moderación individual y lote; estados pendiente|aprobado|rechazado.
- Usuarios/grupos staff; grupos read-only.
- Consultas públicas: buscar, paradas-cercanas, recomendar-rutas.
- Rutas eliminadas: `/api/reportar/`, `/api/sugerir-lugar/`, `/api/reportes-activos/`, `/accounts/*`, `/`, `/dashboard/`.
- Sin paginación; errores DRF 400 `{campo:["mensaje"]}`; 401 sin JWT; 403 sin is_staff; 429 throttle 30/min.

### L2 — Descubrimiento del repositorio (2026-12-21)

- Frontend vanilla JS + Vite 8 + Leaflet, sin router ni test runner. `src/main.js` monolítico, `src/api.js` sin auth, `src/mapa.js`, `src/style.css`.
- Categorías actuales del formulario de puntos (`universidad`, `comercio`, `recreacion`, `gobierno`, `otro`) ya no existen en el modelo; actualizar a `salud|educacion|comercial|transporte|interes_general`.
- Backend confirma: JWT `Authorization: Bearer`; CORS configura orígenes vía `CORS_ALLOWED_ORIGINS`; `VarianteViewSet` público no filtra línea activa; `PuntoInteres.estado` default aprobado en modelo pero `perform_create` fuerza pendiente para no-staff.
- Decisiones de implementación: router con History API + `vercel.json` rewrite; `/panel` y `/panel/:section`; panel en módulos por sección; `auth` con `localStorage`; request wrapper con modo `auth: 'optional'` para endpoints públicos (reintenta anónimo si el token expiró y el refresh falla).

### L3 — Implementación y verificación (2026-12-22)

Implementación completada:
- `src/api.js`: cliente centralizado (`VITE_API_URL`), `tokenStore`, refresh deduplicado ante 401, `ApiError` con `fields` DRF, mensajes localizados 400/401/403/404/429, listados como arreglos directos, modo `auth: 'optional'` (adjunta token si existe y reintenta anónimo si falla), sin token en login/registro/refresh.
- `src/auth.js`: estado de sesión con suscriptores; `login` traduce 401 a "Usuario o contraseña incorrectos."; `hydrateSession` consulta `GET /auth/me/` para hidratar `is_staff`/`is_superuser`/`profile`/`groups`; expiración de sesión limpia tokens y notifica.
- `src/router.js` + `src/main.js`: router History API con `a[data-link]`, shell con navbar dinámico según sesión, guardas `/perfil` y `/panel*` (`is_staff === true`), 403 para no-staff, redirección a `/login?next=...`, limpieza del mapa al cambiar de ruta, `vercel.json` rewrite SPA.
- `src/views/public.js`: usa `POST /api/incidentes/`, `POST /api/puntos-interes/`, `GET /api/incidentes/`, `/api/buscar/`, `/api/paradas-cercanas/`, `/api/recomendar-rutas/`, `/api/lineas/`, `/api/variantes/`, `/api/paradas/`; categorías corregidas; alternativas y recomendación con botón para trazar recorrido; filtrado cliente de datos aprobados/activos porque el backend devuelve datos de moderación cuando el usuario tiene sesión staff.
- `src/views/panel/`: secciones Incidentes (`estado/tipo/linea/search`, moderación individual y lote), Puntos de interés (`estado/categoria/search`, moderación individual y lote), Líneas y Variantes (CRUD, filtro `?activo=`, Desactivar antes que Eliminar con advertencia de cascada), Paradas y Orden en Ruta (CRUD paradas + `/api/ruta-paradas/?variante=`, duplicado de orden mostrado como error 400), Usuarios y Grupos (`/api/usuarios/`, `/api/grupos/` read-only, toggle `is_staff` solo si `is_superuser`, sin eliminar usuario propio).
- `src/style.css`: estilos de navbar, auth, panel/sidebar, tablas, badges, modales, toasts y responsive.
- `.env.example` con `VITE_API_URL=http://127.0.0.1:8000/api`.

Evidencia de verificación:
- `npm run build` (Vite 8.4.4): OK — 21 módulos transformados, `dist/index.html` + `dist/assets/index-*.css` (32.99 kB) + `dist/assets/index-*.js` (248.70 kB).
- Prueba de humo del cliente contra una copia temporal del backend en `/tmp` (migrada y sembrada; el repo backend no se tocó): login y `/auth/me/` hidratan `is_staff`/`is_superuser`, listados como arreglos, filtro staff `?activo=false`, refresh automático ante 401, limpieza y aviso en sesión muerta, fallback anónimo en endpoints opcionales, error 400 con campos DRF, throttle 429 localizado, incidente/punto anónimo creado como `pendiente`, moderación individual y lote, `ruta-paradas` y error 400 de `orden` duplicado, grupos y lectura de `usuarios`, `paradas-cercanas` y `recomendar-rutas`, login inválido 401.
- Limitación: no hay navegador ni DOM runner instalado en el entorno; no se ejecutó prueba E2E de la UI renderizada del panel ni del mapa.
- Espejo en Engram: pendiente — `mem_current_project` resolvió `barinasroutefrontend` pero el almacén de Engram no contiene ese proyecto (`unknown_project`); no se forzó el guardado.

Notas de despliegue (Vercel):
- Variables de entorno del frontend: `VITE_API_URL` con el sufijo `/api` (ej. `https://<backend>/api`); opcional `VITE_API_URL=http://127.0.0.1:8000/api` en local.
- El backend debe incluir el dominio de Vercel en `CORS_ALLOWED_ORIGINS` y permitir el dominio en `DJANGO_ALLOWED_HOSTS`.
- `vercel.json` reescribe todas las rutas a `/index.html` para soportar `/login`, `/registro`, `/perfil`, `/panel` y `/panel/:section`.
