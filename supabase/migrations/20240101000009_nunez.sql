-- =====================================================================
-- Estacionar — 09. Se suma Núñez
--
-- Núñez linda con Belgrano, así que la cobertura sigue siendo continua.
--
-- Además se corrige Belgrano: su polígono anterior se estiraba hasta el
-- norte y se metía en territorio de Núñez. Ahora su límite norte es
-- aproximadamente Av. Congreso, y Núñez toma de ahí hacia arriba.
-- Ambos comparten los mismos vértices en el borde común, así que no
-- queda ninguna franja sin cobertura entre los dos.
--
-- Núñez incluye el Monumental, la estación Núñez y Ciudad Universitaria.
-- Su límite norte es la Av. General Paz: del otro lado ya es provincia.
--
-- No hace falta tocar el frontend: la app lee los barrios desde la base.
-- Se puede ejecutar varias veces sin problema.
-- =====================================================================

-- ------------------------------------------ Belgrano: recorte al norte
update public.service_areas
   set polygon = '[[-58.4180,-34.5545],[-58.3940,-34.5520],[-58.4130,-34.5430],
                   [-58.4460,-34.5490],[-58.4680,-34.5530],[-58.4700,-34.5560],
                   [-58.4620,-34.5680],[-58.4400,-34.5640]]'::jsonb
 where name = 'Belgrano';

-- ------------------------------------------------------- Núñez: alta
insert into public.service_areas (name, polygon, center_lat, center_lng, default_zoom, is_active)
values (
  'Núñez',
  '[[-58.4130,-34.5430],[-58.4460,-34.5490],[-58.4680,-34.5530],[-58.4800,-34.5560],
    [-58.4830,-34.5440],[-58.4600,-34.5340],[-58.4380,-34.5330],[-58.4180,-34.5360]]'::jsonb,
  -34.5455, -58.4620, 14.5, true
)
on conflict (name) do update
  set polygon      = excluded.polygon,
      center_lat   = excluded.center_lat,
      center_lng   = excluded.center_lng,
      default_zoom = excluded.default_zoom,
      is_active    = true;

-- -------------------------------------------------------- verificación
-- Los seis primeros deben dar true; los tres últimos, false.
select
  (select count(*) from public.service_areas where is_active)  as barrios_activos,
  public.is_in_service_area(-34.5453, -58.4497)                as monumental,
  public.is_in_service_area(-34.5420, -58.4420)                as ciudad_universitaria,
  public.is_in_service_area(-34.5605, -58.4530)                as barrancas_belgrano,
  public.is_in_service_area(-34.5810, -58.4210)                as plaza_italia,
  public.is_in_service_area(-34.5875, -58.3930)                as recoleta,
  public.is_in_service_area(-34.5250, -58.4800)                as vicente_lopez_fuera,
  public.is_in_service_area(-34.5560, -58.4900)                as saavedra_fuera,
  public.is_in_service_area(-34.6037, -58.3816)                as obelisco_fuera;
