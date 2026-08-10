# Estacionar

**Encontrá lugares libres y estacionamientos en Palermo.**

Aplicación web mobile-first para reportar y encontrar lugares de estacionamiento liberados por la comunidad en Palermo, CABA. React + TypeScript + Vite + Tailwind, con Supabase (Auth, Postgres, Realtime, RLS, Edge Functions), MapLibre GL sobre OpenStreetMap y despliegue en Vercel.

No incluye inteligencia artificial. No usa datos ficticios: los estacionamientos vienen de OpenStreetMap y los precios solo se muestran si un administrador los verificó.

---

## 1. Decisiones de arquitectura

### La identidad nunca vive en la tabla del mapa

`parking_reports` **no tiene columna de usuario**. El autor está en `report_authors` y quien confirma en `report_confirmations`, ambas privadas por RLS.

Esto resuelve dos cosas a la vez:

1. **Privacidad real**: aunque alguien consulte la tabla base con la anon key, no hay identidad para filtrar.
2. **Realtime**: Supabase Realtime evalúa las políticas RLS antes de entregar un evento. Si la tabla tuviera `user_id` con una política restrictiva, los visitantes anónimos no recibirían actualizaciones. Como la tabla no contiene datos personales, la política de lectura puede ser pública y el mapa se actualiza al instante para todos.

### El cliente lee, el servidor escribe

No existe ninguna política de `insert`/`update`/`delete` sobre `parking_reports`, `coin_transactions` ni `radar_sessions`. Toda escritura pasa por funciones `SECURITY DEFINER`:

| Acción | Función |
|---|---|
| Publicar un lugar | `create_parking_report(lat, lng, calle)` |
| Marcar como ocupado | `confirm_report_occupied(report_id)` |
| Retirar propio | `remove_own_report(report_id)` |
| Denunciar | `flag_report(report_id, motivo)` |
| Activar Radar | `activate_radar(lat, lng, radio)` |
| Corregir un estacionamiento | `report_business_issue(...)` |
| Moderación / panel | `admin_*` (verifican `is_admin()` en el servidor) |

El saldo de ParkCoins tiene además un candado extra: el trigger `guard_profile_update` rechaza cualquier `UPDATE` del cliente sobre `coins_available`, `coins_pending`, `level`, `reliability` o `account_status`. Solo el owner de las funciones puede tocarlos.

### Vencimiento a prueba de cron caído

La vista `public_parking_reports` filtra `expires_at > now()`. Aunque la tarea programada no corra, **el mapa nunca muestra un reporte vencido**. `expire_stale_reports()` es idempotente: correrla dos veces no descuenta monedas dos veces.

### Estructura

```
estacionar/
├── src/
│   ├── components/
│   │   ├── ui/            BottomSheet, ConfirmDialog, EmptyState, Spinner, CoinBadge…
│   │   ├── layout/        AppLayout, BottomNav, Sidebar, ProtectedRoute, PageHeader
│   │   ├── map/           MapView (MapLibre), markers.ts (SVG), SearchBar, MapFilters, MapLegend
│   │   ├── reports/       ReportSheet, ReportDetail, BusinessDetail, LocationPrompt
│   │   └── ErrorBoundary.tsx
│   ├── context/           AuthContext, LocationContext, ToastContext
│   ├── hooks/             useReports, useBusinesses, useRadar, useNotifications, useServiceArea
│   ├── lib/               supabase.ts, types.ts, geo.ts, format.ts, constants.ts
│   ├── pages/             MapPage, RewardsPage, ActivityPage, ProfilePage, auth/*, admin/*
│   ├── App.tsx  main.tsx  index.css
├── supabase/
│   ├── migrations/        01 esquema · 02 índices+triggers · 03 funciones · 04 vistas
│   │                      05 RLS · 06 realtime+cron · 07 área de servicio
│   └── functions/         import-osm-parkings · maintenance · _shared
├── .env.example  vercel.json  tailwind.config.js  vite.config.ts
└── TESTING.md
```

---

## 2. Instalar y correr localmente

Requiere Node 18 o superior.

```bash
npm install
cp .env.example .env
# completá VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY
npm run dev
```

Queda en `http://localhost:5173`.

```bash
npm run build       # compila TypeScript y genera dist/
npm run preview     # sirve dist/ localmente
npm run typecheck   # solo verificación de tipos
```

---

## 3. Configurar Supabase

### 3.1 Crear el proyecto

1. Entrá a [supabase.com](https://supabase.com) y creá un proyecto (elegí la región más cercana, por ejemplo São Paulo).
2. Copiá de **Project Settings → API**:
   - *Project URL* → `VITE_SUPABASE_URL`
   - *anon public* → `VITE_SUPABASE_ANON_KEY`

La *service role key* **no va nunca al frontend**. Solo la usan las Edge Functions.

### 3.2 Aplicar las migraciones

**Opción A — Supabase CLI (recomendada)**

```bash
npm install -g supabase
supabase login
supabase link --project-ref TU_PROJECT_REF
supabase db push
```

**Opción B — SQL Editor**

Pegá y ejecutá, **en orden**, cada archivo de `supabase/migrations/`:

```
20240101000001_schema.sql
20240101000002_indexes_triggers.sql
20240101000003_functions.sql
20240101000004_views.sql
20240101000005_rls.sql
20240101000006_realtime_cron.sql
20240101000007_seed_service_area.sql
```

### 3.3 Configurar Auth

En **Authentication → Providers → Email**:

- Activá *Enable Email provider* y *Confirm email*.
- Contraseña mínima: 8 caracteres.

En **Authentication → URL Configuration**:

- *Site URL*: `http://localhost:5173` en desarrollo, tu dominio de Vercel en producción.
- *Redirect URLs*: agregá `http://localhost:5173/**` y `https://TU-DOMINIO.vercel.app/**`.

Los correos de verificación y recuperación usan las plantillas por defecto de Supabase; podés traducirlas en **Authentication → Email Templates**.

### 3.4 Habilitar Realtime

La migración 06 agrega `parking_reports` y `notifications` a la publicación `supabase_realtime`. Verificalo en **Database → Replication**.

### 3.5 Crear el primer administrador

Registrate desde la app, verificá el correo y después ejecutá en el SQL Editor:

```sql
insert into public.admin_users (user_id, role)
select id, 'admin' from auth.users where email = 'tu@correo.com';
```

Recargá la app: aparece **Panel** en la barra lateral y `/admin` queda accesible.

### 3.6 Desplegar las Edge Functions

```bash
supabase functions deploy import-osm-parkings
supabase functions deploy maintenance
```

Cargá los secretos (nunca con prefijo `VITE_`):

```bash
supabase secrets set \
  OVERPASS_API_URL=https://overpass-api.de/api/interpreter \
  MAINTENANCE_SECRET=$(openssl rand -hex 32)
```

`SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` ya están disponibles por defecto en el entorno de las funciones.

### 3.7 Importar los estacionamientos de OpenStreetMap

Entrá a `/admin/estacionamientos` y tocá **Importar desde OpenStreetMap**. La función:

- Consulta la Overpass API por `amenity=parking` en el bounding box de Palermo.
- Descarta lo que no tenga nombre y lo que sea de acceso privado.
- Normaliza nombre, dirección, teléfono, horarios y servicios **tal como están en OSM**.
- Deja `price_hour` y `price_stay` en `NULL`: OSM no tiene precios confiables y no se inventan.
- Guarda todo con `source = 'osm'` y `verified = false`.

Los registros sin verificar se ven en el mapa marcados como tales. Un administrador los revisa, completa precios y horarios reales y recién ahí los marca como verificados.

También podés invocarla por API con el token de un admin:

```bash
curl -X POST "https://TU-PROYECTO.supabase.co/functions/v1/import-osm-parkings" \
  -H "Authorization: Bearer ACCESS_TOKEN_DE_UN_ADMIN"
```

### 3.8 Tareas programadas

Los reportes vencen a los 15 minutos y las sesiones de Radar a los 30. `run_maintenance()` cierra ambos.

**Opción A — pg_cron (incluido en la migración 06)**

Habilitá `pg_cron` en **Database → Extensions**. La migración programa la tarea cada minuto. Verificá:

```sql
select * from cron.job;
```

**Opción B — Edge Function `maintenance`**

Si tu plan no incluye pg_cron, programá un POST cada minuto (GitHub Actions, cron-job.org, Vercel Cron):

```bash
curl -X POST "https://TU-PROYECTO.supabase.co/functions/v1/maintenance" \
  -H "x-maintenance-secret: TU_MAINTENANCE_SECRET"
```

Recordá: aunque la tarea no corra, la vista del mapa ya excluye lo vencido. El cron solo mantiene prolijos los estados y las monedas pendientes.

---

## 4. Desplegar en Vercel

1. Subí el repositorio a GitHub.
2. En Vercel, **New Project → Import** y elegí el repo.
3. Framework: **Vite**. Build: `npm run build`. Output: `dist`. (Ya viene en `vercel.json`.)
4. En **Environment Variables** cargá, para Production, Preview y Development:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Deploy.
6. Volvé a Supabase → **Authentication → URL Configuration** y agregá el dominio de Vercel como *Site URL* y en *Redirect URLs*.

`vercel.json` ya incluye el rewrite de SPA (para que `/perfil` o `/admin` funcionen al recargar) y cabeceras de seguridad: `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` y `Permissions-Policy` restringiendo geolocalización al propio origen.

---

## 5. Cómo funciona el producto

### Ubicación y privacidad

Antes de tocar la API del navegador, la app muestra un aviso propio explicando para qué se usa la ubicación. El permiso del navegador se pide **solo** después de tocar *Permitir ubicación*.

Si el usuario acepta: la posición vive únicamente en memoria del navegador, se dibuja en su mapa y sirve para calcular distancias. **No se envía a Supabase, no se guarda en el perfil y no se registra historial.**

Si rechaza: el mapa arranca en Palermo, se puede buscar por calle y el permiso se vuelve a pedir desde *Perfil → Permiso de ubicación*.

### Ciclo de vida de un reporte

```
create_parking_report()  →  available (15 min)
                             ├─ otro usuario confirma  → occupied
                             ├─ el autor lo retira     → removed
                             ├─ 3 denuncias            → disputed → moderación
                             └─ pasan 15 minutos       → expired
```

Marcadores: verde intenso 0–5 min, verde medio 5–10 min, verde apagado 10–15 min. Etiquetas: *Recién reportado*, *Hace 2 min*, *Hace 8 min*, *Por vencer*.

### ParkCoins

| Evento | ParkCoins |
|---|---|
| Publicar un reporte | +2 **pendientes** |
| Alguien confirma que se ocupó | esas 2 se confirman + 8 más |
| **Total de un reporte confirmado** | **10** |
| Primer reporte confirmado del día | +5 extra |
| Reporte vencido sin confirmar | las 2 pendientes se anulan |
| Reporte retirado o dado de baja | las 2 pendientes se anulan |

El autor no puede confirmar su propio reporte y nadie puede confirmar dos veces el mismo. Cada movimiento deja asiento en `coin_transactions`: **no se modifica un saldo sin registrar la transacción**.

Las ParkCoins no son dinero real, no se retiran, no se transfieren, no reservan lugares y no garantizan disponibilidad. La arquitectura deja lugar para futuros descuentos con estacionamientos asociados (`parking_businesses` ya distingue verificados), pero no se muestra ningún comercio ni promoción que no exista.

### Radar

50 ParkCoins por 30 minutos, radio de 300, 500 u 800 metros, una sola sesión activa por usuario. El débito, la creación de la sesión y el asiento contable ocurren en **una sola transacción**: si algo falla, Postgres revierte todo y las monedas nunca se pierden.

Cuando alguien publica un lugar dentro del radio, `notify_radar_sessions()` inserta una fila en `notifications` y el aviso llega por Realtime al navegador del usuario, que resalta el marcador en el mapa.

### Límites del área

El polígono de Palermo vive en la tabla `service_areas` y se valida **en los dos lados**: en el cliente (para avisar antes de enviar) y en `create_parking_report()` / `activate_radar()` con la función `is_in_service_area()`. Para cambiar el área, editá el polígono:

```sql
update public.service_areas
   set polygon = '[[-58.4440,-34.5995], ...]'::jsonb
 where name = 'Palermo';
```

---

## 6. Seguridad

- **RLS activo en todas las tablas.** Cada usuario ve solo su perfil, sus transacciones, sus reportes, sus radares y sus notificaciones.
- **Saldo intocable desde el cliente**, garantizado por política + trigger.
- **Autor anónimo**: la tabla del mapa no contiene identidad; la vista pública tampoco.
- **Solo administradores** editan estacionamientos, resuelven denuncias, sancionan cuentas y ajustan monedas. La verificación de rol ocurre en el servidor (`is_admin()` dentro de cada función), no en el frontend.
- **Cuentas limitadas o suspendidas** no pueden publicar ni confirmar.
- **Límites de frecuencia**: 1 reporte por minuto, 5 por hora, y bloqueo de reportes activos a menos de 25 metros.
- **Sanitización** de todo texto libre (`sanitize_text`) contra caracteres de control y `<`/`>`.
- **Auditoría** en `audit_logs` de cada acción sensible, visible solo para administradores.
- **Transacciones atómicas** en confirmaciones y en el Radar.
- **Errores en español**, sin filtrar detalles internos.

---

## 7. Atribuciones y límites de uso

- Cartografía y datos: **© colaboradores de OpenStreetMap**, bajo ODbL. La atribución se muestra en el mapa.
- Las teselas usan el servidor público de OSM, sujeto a su [política de uso](https://operations.osmfoundation.org/policies/tiles/). Para producción con tráfico real conviene contratar un proveedor de teselas (MapTiler, Stadia Maps, Protomaps) y cambiar `MAP_STYLE_TILES` en `src/lib/constants.ts`.
- La búsqueda y la geocodificación inversa usan **Nominatim**, con su propia [política de uso](https://operations.osmfoundation.org/policies/nominatim/): las consultas están limitadas por debounce y acotadas al bounding box de Palermo. Para volumen alto, usá una instancia propia o un servicio pago.

---

## 8. Estado y próximos pasos

Implementado y verificado: autenticación completa, perfiles, mapa con clustering y Realtime, reportes con vencimiento, confirmaciones, ParkCoins con libro contable, Radar, moderación, panel administrativo, importación desde OSM y RLS.

Pendiente para una versión siguiente: notificaciones push fuera de la app (Web Push), parser real de `opening_hours` de OSM para calcular abierto/cerrado, PostGIS con índices GIST si el volumen de reportes crece, y descuentos con estacionamientos asociados.

Ver `TESTING.md` para el plan de pruebas y los resultados de la verificación funcional.
