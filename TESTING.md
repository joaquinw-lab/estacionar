# Pruebas — Estacionar

Dos partes: lo que se verificó automáticamente contra un Postgres 16 real ejecutando las migraciones, y el guion manual para probar la interfaz.

---

## Parte A · Verificación de la base de datos (ejecutada)

Las siete migraciones se aplicaron sobre un Postgres 16 limpio con stubs de `auth.users`, `auth.uid()` y los roles `anon` / `authenticated` / `service_role`. **Ninguna migración produjo errores.** Después se ejecutó la lógica de negocio con dos usuarios.

| # | Caso | Esperado | Resultado |
|---|---|---|---|
| 1 | Alta de usuario | Perfil creado por trigger | 2 perfiles para 2 usuarios |
| 2 | `create_parking_report` en Palermo | +2 ParkCoins pendientes, `reports_count` = 1 | Correcto |
| 3 | Reportar fuera del área (Obelisco) | Rechazo | *"Por ahora, Estacionar funciona únicamente en Palermo."* |
| 4 | Segundo reporte inmediato | Rechazo por límite de frecuencia | *"Esperá un minuto antes de publicar otro lugar."* |
| 5 | El autor confirma su propio reporte | Rechazo | *"No podés confirmar tu propio reporte."* |
| 6 | Columnas de `public_parking_reports` | Sin identidad | `id, lat, lng, street_address, created_at, expires_at, author_trust, confirmations_count, seconds_left, age_seconds` |
| 7 | Otro usuario confirma ocupación | Autor recibe 10 + 5 de bonus diario | `{"ok": true, "author_reward": 15}` |
| 8 | Confirmar dos veces | Rechazo | *"Ese lugar ya no está disponible."* |
| 9 | Estado del autor tras confirmar | 15 disponibles, 0 pendientes, 1 confirmado, 100% confiable | Correcto |
| 10 | Libro contable | 3 asientos: `report_created` +2, `report_confirmed` +8, `daily_bonus` +5 | Correcto |
| 11 | Radar sin saldo | Rechazo | *"Te faltan ParkCoins para activar el Radar."* |
| 12 | Radar con saldo | Débito de 50 en la misma transacción (75 → 25) | Correcto |
| 13 | Segundo Radar simultáneo | Rechazo | *"Ya tenés un Radar activo."* |
| 14 | Reporte nuevo dentro del radio | 1 notificación para el dueño del Radar | Correcto |
| 15 | `expire_stale_reports()` | 1 reporte vencido, pendientes anuladas | Correcto (pendientes → 0) |
| 16 | Correrla de nuevo | Idempotente, sin doble descuento | Devolvió 0 |
| 17 | Vista pública tras vencer | 0 filas | Correcto |
| 18 | Auditoría | Registros de cada acción sensible | Correcto |

### RLS (con los roles de Supabase)

| # | Caso | Esperado | Resultado |
|---|---|---|---|
| 19 | Usuario cambia su propio saldo | Rechazo | *"Estos campos del perfil solo los modifica el servidor."* |
| 20 | Usuario cambia su nombre visible | Permitido | Guardado, saldo intacto en 25 |
| 21 | `INSERT` directo en `parking_reports` | Denegado | `permission denied for table parking_reports` |
| 22 | `INSERT` directo en `coin_transactions` | Denegado | Denegado |
| 23 | Leer perfiles ajenos | Solo el propio | 1 fila |
| 24 | Leer `report_authors` | Solo los propios | 1 fila |
| 25 | Usuario común edita estacionamientos | 0 filas afectadas | Correcto |
| 26 | `is_admin()` de un usuario común | `false` | Correcto |
| 27 | Usuario común lee `audit_logs` | 0 filas | Correcto |
| 28 | Anónimo lee `profiles` | Denegado | `permission denied for table profiles` |
| 29 | Anónimo lee `report_authors` | Denegado | `permission denied for table report_authors` |
| 30 | Anónimo lee `parking_reports` | Permitido (sin identidad en la tabla) | Correcto |

### Frontend

| Comando | Resultado |
|---|---|
| `npx tsc --noEmit` | Sin errores |
| `npm run build` | Compila. `index` 277 kB (83 kB gzip), `maplibre` 802 kB (218 kB gzip), CSS 94 kB (14 kB gzip) |

Para reproducir la Parte A hace falta un Postgres local con los stubs de `auth`; en un proyecto Supabase real basta con `supabase db push` y correr los mismos `select` desde el SQL Editor.

---

## Parte B · Guion de pruebas manuales

### 1. Registro y verificación de correo
1. `/crear-cuenta` → nombre, correo, contraseña de 8+ caracteres.
2. Con menos de 8 caracteres el botón queda deshabilitado y aparece el aviso.
3. Enviar → pantalla *Revisá tu correo*.
4. Abrir el enlace del correo → `/correo-verificado` con confirmación.
5. Registrar el mismo correo otra vez → *"Ese correo ya tiene una cuenta."*

### 2. Inicio y cierre de sesión
1. `/entrar` con contraseña incorrecta → *"El correo o la contraseña no coinciden."*
2. Con credenciales válidas → redirige al mapa; la barra lateral muestra el saldo.
3. Recargar la página → la sesión persiste.
4. *Perfil → Cerrar sesión* → pide confirmación; después el mapa sigue visible pero sin acceso a reportar.

### 3. Recuperación de contraseña
1. `/recuperar` con el correo → pantalla de confirmación.
2. Abrir el enlace → `/nueva-contrasena`, campos habilitados.
3. Contraseñas distintas → *"Las contraseñas no coinciden."*
4. Guardar → aviso de éxito y redirección al mapa.
5. Abrir `/nueva-contrasena` directamente sin enlace → campos deshabilitados.

### 4. Geolocalización aceptada
1. Tocar el botón de centrar → aparece el aviso propio con el texto de privacidad.
2. *Permitir ubicación* → recién ahí el navegador pide permiso.
3. Aceptar → punto azul con círculo de precisión; el botón de centrar queda en azul.
4. Verificar en la pestaña Red del navegador: **ninguna petición envía las coordenadas a Supabase**.

### 5. Geolocalización rechazada
1. Tocar *Ahora no* → el aviso se cierra, el mapa sigue en Palermo.
2. Denegar el permiso del navegador → *Perfil → Permiso de ubicación* muestra *Bloqueado desde el navegador*.
3. Todo lo demás sigue funcionando: buscar, ver lugares, ver estacionamientos.

### 6. Búsqueda manual
1. Escribir "Santa Fe" (3+ caracteres) → resultados tras el debounce.
2. Elegir uno → el mapa vuela a esa posición.
3. Escribir una dirección de otro barrio → *"No encontramos esa dirección en Palermo."*

### 7. Crear un reporte
1. Sin sesión, tocar *Liberé un lugar* → redirige a `/entrar`.
2. Con sesión → aparece el aviso de seguridad ("Publicá el lugar únicamente cuando estés detenido…").
3. Con ubicación activa, el marcador arranca ahí; tocar otro punto del mapa lo mueve.
4. La calle aproximada se completa sola por geocodificación inversa.
5. Tocar un punto fuera de Palermo → *"Por ahora, Estacionar funciona únicamente en Palermo."*
6. Publicar → aviso de éxito y +2 ParkCoins pendientes en Recompensas.
7. Publicar otro enseguida → mensaje de límite de frecuencia.
8. Publicar a menos de 25 metros de uno activo → mensaje de duplicado.

### 8. Ver el reporte desde otra cuenta (Realtime)
1. Abrir la app en otro navegador o ventana privada con otra cuenta.
2. El marcador verde aparece **sin recargar**.
3. Abrir el detalle: dirección aproximada, antigüedad, distancia (si hay permiso), nivel de confianza y aviso legal.
4. Comprobar que **en ningún lado figura quién lo publicó**.

### 9. Confirmar ocupación
1. Desde la cuenta autora, el detalle muestra *Retirar mi reporte*, no *Ya está ocupado*.
2. Desde otra cuenta, *Ya está ocupado* → diálogo de confirmación.
3. Confirmar → el marcador desaparece **en ambas ventanas al instante**.
4. En la cuenta autora: Recompensas muestra +10 (o +15 si es el primero del día) y el pendiente pasa a 0.
5. Intentar confirmar de nuevo el mismo lugar → *"Ese lugar ya no está disponible."*

### 10. Vencimiento a los 15 minutos
1. Publicar un lugar y esperar. La etiqueta pasa de *Recién reportado* a *Hace N min* y a *Por vencer* en los últimos 2 minutos.
2. El marcador se aclara: verde intenso → medio → apagado.
3. A los 15 minutos desaparece del mapa aunque la tarea programada no haya corrido.
4. En Actividad el reporte queda como *Vencido* y sin recompensa.

### 11. Radar
1. Con menos de 50 ParkCoins el botón está deshabilitado y explica cuántas faltan.
2. Con saldo, elegir radio y activar → diálogo de confirmación, débito de 50 y cuenta regresiva.
3. El círculo amarillo del radio aparece en el mapa.
4. Intentar activar otro → *"Ya tenés un Radar activo."*
5. Desde otra cuenta, publicar un lugar dentro del radio → aviso dentro de la app y el marcador se resalta.
6. Publicar uno fuera del radio → no llega aviso.
7. A los 30 minutos el Radar termina solo.

### 12. Denuncias y moderación
1. *Información incorrecta* → escribir el motivo y enviar.
2. Denunciar dos veces el mismo lugar → *"Ya enviaste una denuncia sobre este lugar."*
3. En `/admin/moderacion` aparece la denuncia; *Dar de baja* saca el reporte del mapa y anula las monedas pendientes; *Rechazar* lo devuelve a disponible.

### 13. Estacionamientos
1. En `/admin/estacionamientos`, *Importar desde OpenStreetMap* → cantidad importada.
2. Los importados quedan con *sin verificar* y sin precios.
3. Abrir uno en el mapa: nombre, dirección, horarios si OSM los tiene, *"Sin precio verificado"*, servicios, última actualización y origen.
4. *Llamar* está deshabilitado si no hay teléfono cargado.
5. *Informar datos incorrectos* → llega a `/admin/moderacion`.
6. Cargar un precio y marcar *Precios verificados* → recién entonces se muestra en el detalle.
7. *Ocultar* saca el estacionamiento del mapa.

### 14. Panel administrativo
1. Con una cuenta normal, entrar a `/admin` → *"No tenés acceso a esta sección"*, y la barra lateral no muestra el enlace.
2. Con una cuenta admin: resumen con estadísticas reales, usuarios con cambio de estado, ajuste de ParkCoins (queda asiento en el libro), auditoría con cada acción.
3. Marcar una cuenta como *limitada* → esa cuenta no puede publicar y ve el aviso en su perfil.

### 15. Diseño, accesibilidad y errores
1. Probar en 360×640, 768×1024 y 1440×900: navegación inferior en móvil, barra lateral en escritorio, paneles deslizables abajo en móvil.
2. Navegar con Tab: el foco es visible en todos los controles; `Escape` cierra paneles y diálogos.
3. Activar *reducir movimiento* en el sistema → las animaciones se desactivan.
4. Cortar la conexión → aviso de conexión con botón *Reintentar*.
5. Vaciar la base de reportes → mensajes de lista vacía sin datos ficticios.
6. Fechas en formato argentino y hora de `America/Argentina/Buenos_Aires`.
7. Consola del navegador sin errores.
