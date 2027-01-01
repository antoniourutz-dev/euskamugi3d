# Euskamugi · Gasteiz 3D 3.5

Visor de transporte público y movilidad para Vitoria-Gasteiz, Bilbao y Donostia. Node 22 o posterior. Las dependencias del navegador están en `public/lib`, con sus licencias. No hace falta instalar paquetes para usar el visor.

- `node scripts/preview.mjs` sirve el visor y los datos en el puerto local 4173.
- `npm test` verifica la red, el calendario, las posiciones y las capas geográficas. La variable opcional `PB_DIR` apunta a un directorio con capturas simultáneas de GTFS-RT de un día de servicio de la red incluida.
- `node scripts/build.mjs` genera el módulo Worker autocontenido en `dist/server/index.js`. Las rutas de `edge.js` solo consultan fuentes públicas predefinidas.

## Lectura del mapa y servicios cercanos

En Transporte se puede alternar entre «Con vehículos» y «Solo líneas» sin cambiar los filtros. En el mapa 3D, al tocar un recorrido o su etiqueta se abre la línea. En la vista general se separan los trazos paralelos de las familias principales o de una selección de hasta cinco líneas. La separación desaparece al acercarse. Las paradas, los vehículos y el cálculo de rutas conservan sus coordenadas reales.

«Servicios cercanos» está en Movilidad, en las fichas de parada y en Horarios por zona. La consulta descarga bajo demanda un índice por área. Las distancias son en línea recta desde el punto indicado. Al elegir un resultado desde una parada, el planificador puede usarla como origen. El filtro de silla de ruedas exige la etiqueta explícita `wheelchair=yes` en el lugar y no certifica el itinerario.

Los índices `public/data/services-*.json` se distribuyen bajo [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), derivados de [© colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright). Son inventarios parciales, sin estado operativo ni ocupación en directo. Cada resultado conserva el identificador de su nodo o vía. «Junto a» identifica la vía con nombre más próxima en un radio de 80 m.

Para actualizarlos, usa un extracto regional con fecha de replicación, Python con osmium y Shapely 2, y ejecuta `python scripts/services.py pv.osm.pbf`. Revisa los conteos de las cuatro zonas, ejecuta `node --test scripts/view-test.mjs` y versiona los cuatro índices juntos. El despliegue no procesa el PBF.

## Asistente de movilidad

El servidor consulta fuentes predefinidas. El navegador recibe los datos por ciudad y fecha. `public/context.js` normaliza la hora civil de Madrid, valida los avisos con fecha y conserva una selección de encuentros y desvíos contrastados con enlaces oficiales. Su vigencia acaba al terminar cada franja horaria. La colección de partidos, carreras y desfiles requiere mantenimiento. La agenda automática de Kulturklik usa el código NORA 46 de Vitoria-Gasteiz en Álava y conserva sesiones con hora identificable y recinto localizado.

La previsión de [Open-Meteo](https://open-meteo.com/) incluye ocho días. El respaldo horario de AEMET para Vitoria-Gasteiz cubre un periodo más corto y expresa la precipitación en milímetros. El respaldo de tráfico utiliza únicamente avisos recientes de Open Data Euskadi, con cobertura parcial. El planificador ofrece hasta quince días según el calendario GTFS. Sin previsión, la luz sigue una aproximación solar y la comparación omite el efecto meteorológico. Las incidencias actuales de [Trafikoa](https://www.trafikoa.euskadi.eus/) caducan a los diez minutos. Los avisos de obra municipales tienen su propio intervalo de validez. Se distingue la proximidad de un corte de una prohibición confirmada. Un corte expreso de carril bici activa una búsqueda de desvío o tramos a pie en 55 m alrededor del punto comunicado.

`public/prediction.js` puntúa alternativas según duración, espera, paseo, cambios, lluvia, rachas y proximidad al aviso a la hora aproximada de paso. El margen por contexto es orientativo, de 1 a 18 minutos. Se comparan hasta seis candidatos por modo de transporte colectivo. Se adelanta la caminata de acceso si hay margen y se contrastan salidas al cambio de hora para evitar precipitaciones próximas en trayectos sin horario fijo. El cálculo respeta la primera hora posible de salida y mantiene intactas las horas de los vehículos. El modelo no mide ocupación, no reserva plazas y no predice existencias de bicicletas.

`public/street-scene.js` genera los modelos articulados y los andenes, orientados según el trazado. El visor usa WebGL2 o una proyección por software de las mismas geometrías de calle. Las marquesinas son representaciones esquemáticas y no acreditan el equipamiento real de una parada.

## Planificador

El buscador y el cálculo de rutas funcionan localmente. La ubicación se solicita al pulsar el botón correspondiente. Las rutas que el usuario guarda expresamente se almacenan en localStorage y se pueden retirar con la misma estrella. No se envían orígenes ni destinos al servidor para calcular una ruta.

El grafo de OpenStreetMap conserva accesos a pie, escaleras, cruces y sentidos de circulación ciclista. Se camina con la bici por los enlaces peatonales. La conexión de cada punto a la red es aproximada y se descarta si supera 115 m. Evitar escaleras excluye los tramos identificados y no garantiza la accesibilidad. Velocidad peatonal base 1,32 m/s. La estimación de MugiBIKE incluye 120 s de recogida y devolución y utiliza lecturas actuales, sin prever el inventario futuro.

El cálculo de transporte incluye todas las líneas aunque estén ocultas en el visor. Se explora una ventana de tres horas, hasta 870 s de acceso o salida a pie, un transbordo como máximo, enlaces de hasta 285 m en línea recta y 230 s por la red peatonal, con 45 s mínimos para la primera subida y un margen adicional de 90 s en el transbordo. La simulación se identifica en la ficha. Las pantallas interurbanas usan la fecha real. La opción de salida de tren o autobús reserva 15 min por defecto. El módulo permite elegir el margen.

El panel de la estación ferroviaria toma el [GTFS de Renfe](https://data.renfe.com/dataset/horarios-de-alta-velocidad-larga-distancia-y-media-distancia) para la estación 11208. Se agrupan tramos que comparten hora y número de tren. Las previsiones de [autobuses interurbanos](https://www.vitoria-gasteiz.org/wb021/was/we001Action.do?accion=cuadroMando&accionWe001=ficha&claveArea=1&claveTema=259&idioma=es) proceden del panel municipal. Solo se muestra el tramo urbano para conectar con el autobús a [Foronda](https://www.aena.es/es/vitoria/como-llegar/autobus.html).

## Viajes puerta a puerta y ciudades 3D 2.7

Las redes de Bilbao y Donostia usan el mismo motor, iluminación, fachadas, vehículos y andenes que Vitoria. Los edificios singulares se han modelado de forma aproximada. El metro se proyecta en superficie. Desde el selector de municipios se puede acercar el mapa y filtrar por paradas próximas al núcleo. La distancia al núcleo es orientativa. Para ver un recorrido fuera del área 3D, la vista completa pasa a 2D.

- `/viaje.html?ciudad=bi&zona=Getxo` abre Getxo.
- `/viaje.html?ciudad=bi&linea=L2` abre el trazado de la L2.
- `/viaje.html?ciudad=ss&linea=T1` abre el Topo entre Lasarte-Oria y Hendaia.

Metro Bilbao agrupa los viajes de L1 y L2 en MB. El ramal se distingue por las estaciones atendidas. Las circulaciones que solo recorren el tramo compartido se identifican como L1/L2. En las líneas de Euskotren se cuentan los nombres de estación distintos. Cada variante conserva sus propios andenes. Se usa el horario oficial del día para la circulación y se conservan los trazados de otros días del calendario para la consulta. Las líneas sin expediciones publicadas se identifican aparte.

Las fuentes de [Bilbobus](https://data.ctb.eus/dataset/autobuses-bilbobus) incluyen el Ayuntamiento y CTB (CC BY 4.0), además de Moveuskadi. Para [PESA](https://nap.transportes.gob.es/ConjuntoDato/Detail/1032) y Bilbobus se leen GTFS-RT y SIRI Vehicle Monitoring. Si falta el identificador de expedición o la marca temporal, se descarta la posición. Se admiten lecturas de hasta 100 segundos en GTFS-RT y 180 segundos en SIRI. Las lecturas antiguas, vacías, alejadas del trazado o sin coincidencia de servicio se sustituyen por la estimación.

El planificador se abre desde «Cómo llegar», desde las expediciones de «Conexiones» y en `/viaje.html`. La demostración pública de los puntos de referencia `/viaje.html?desde=vg&hasta=ar` une Virgen Blanca y Herriko Plaza. El parámetro `ciudad` admite `vg`, `bi`, `ss` y `ar`. Los enlaces usan códigos de ciudad. La función «Mi casa» es opcional, se guarda en el navegador y puede borrarse desde el formulario. La pantalla anterior transfiere los extremos mediante sessionStorage y la nueva los retira al entrar. El cálculo usa un Worker local. Las teselas externas se solicitan según el área visible del mapa y quedan fuera de la caché de la PWA.

Se combinan tramos a pie, hasta dos vehículos urbanos en cada extremo y un servicio entre localidades. Se excluyen embarques y descensos prohibidos, cancelaciones identificadas y saltos de parada. Se puede fijar la llegada o la salida. Los enlaces urbanos reservan 105 segundos además del paseo. El acceso a un servicio interurbano reserva de 5 a 30 minutos, con 10 de inicio. El límite se calcula con la hora más temprana entre la publicada y la prevista. El usuario puede elegir otra salida o recalcular desde una parada de enlace. En otros municipios solo se admite la parada de un servicio compatible y sin reserva previa. La búsqueda acota los recorridos y devuelve hasta cuatro combinaciones. Puede haber más opciones fuera de estos límites.

Para el día actual se consultan los datos en primer plano cada 30 segundos. Se distinguen posición por horario, previsión ajustada y coordenada reciente que coincide con la expedición y el trazado. GTFS-RT sin entidades, caducado o incompatible se descarta. El panel del Ayuntamiento de Vitoria da andenes provisionales cuando coinciden estación, expedición y minuto de paso sin conflicto. Los horarios de otros días son teóricos. Los criterios de acceso, las áreas de cobertura y la validación de fuentes se prueban en `scripts/travel-test.mjs`.

Las copias de horarios proceden de [Moveuskadi](https://opendata.euskadi.eus/transport/moveuskadi/data-index.json) y de Renfe. El visor usa los GTFS de Bilbobus, Metro Bilbao, Dbus, Arrasate, Euskotren y PESA junto con los datos ya incluidos de Vitoria y las conexiones regionales. Para regenerarlos, usar los archivos de los operadores incluidos en `areaOps` con el nombre `gtfs_OPERADOR.zip` junto a los calendarios de las versiones anteriores. El callejero y la geometría 3D se derivan de [OpenStreetMap, ODbL](https://www.openstreetmap.org/copyright) mediante el extracto de Geofabrik. La altura de los edificios sin datos suficientes es orientativa.

```sh
node scripts/areas.mjs cache 20261228
node scripts/stations26.mjs
python scripts/towns.py cache
python scripts/areas27.py cache
```

Para las geometrías, colocar el fichero `euskadi.osm.pbf` en la carpeta de trabajo, vaciar los subdirectorios intermedios de geometrías si se cambia de extracto y utilizar osmium y Shapely 2. Los programas de generación y los datos empaquetados quedan en la fuente de la versión. Los mensajes de tiempo real se procesan solo en memoria.

## Mapa de conexiones 2.5

Abre [Mapa interurbano](/conexiones.html?mapa=1), busca por línea o localidad y selecciona un vehículo o la ficha de un servicio. La hora junto al punto de Vitoria corresponde a esa parada. La reproducción abarca el viaje completo, incluida la parte anterior a Vitoria. Seguir centra el mapa y se interrumpe al arrastrar. La simulación utiliza exclusivamente el horario y admite pausa, búsqueda de hora y velocidades ×10, ×60 y ×300.

El mapa consulta las posiciones cada 20 segundos mientras permanece abierto y visible. Las coordenadas de [Renfe](https://data.renfe.com/es/dataset/posicion-vehiculos-av-ld-md) y las de Moveuskadi se validan por viaje, fecha cuando está disponible, proximidad al recorrido y antigüedad. La posición GPS se representa en la coordenada publicada. Si falta la hora individual se indica la de publicación. Para Renfe se admite la diferencia de huso en la cabecera Unix solo cuando la fecha HTTP Last-Modified es reciente y confirma el desfase de Madrid con cinco segundos de tolerancia. Se descartan los mensajes de posición GTFS-RT pasados 100 segundos y las lecturas SIRI de Alavabus pasados 180 segundos.

Las estimaciones interpolan la distancia entre las dos paradas del tramo y respetan las esperas y los ajustes de horario disponibles. Los servicios a demanda sin confirmar quedan fuera del listado activo. Las salidas municipales que carecen de un viaje GTFS identificable siguen disponibles en el tablero. La presencia de una señal GPS no garantiza la precisión de la hora de paso. Si la previsión contradice el progreso se identifica el horario teórico.

### Geometría y atribución

Se emplea [Leaflet 1.9.4](https://leafletjs.com/) con licencia en `public/lib/leaflet-LICENSE.txt`. El mapa detallado usa teselas de [OpenStreetMap](https://www.openstreetmap.org/copyright) bajo demanda. La base local simplificada y los itinerarios probables de La Unión proceden de datos © OpenStreetMap contributors bajo ODbL. La geometría ferroviaria aproximada usa los [tramos de Adif](https://www.arcgis.com/home/item.html?id=4ec7c0fb3cab42b0b488d65e65eeb7aa) © Administrador de infraestructuras ferroviarias. PESA y Alavabus usan formas GTFS simplificadas por pares de paradas. Si falta una geometría compatible se conecta el tramo de forma esquemática y se advierte en la ficha. Las variantes de una misma pareja de paradas pueden compartir geometría.

Para regenerar `public/data/atlas25.json` después de `scripts/regions.mjs`, usa un directorio de trabajo nuevo con los GTFS, [el extracto del País Vasco de Geofabrik](https://download.geofabrik.de/europe/spain/pais-vasco-latest.osm.pbf) como `euskadi.osm.pbf` y la capa 0 de los tramos en servicio de Adif en GeoJSON EPSG 4326 como `tracks.geojson`, incluidos DEPORIGEN y DEPDESTINO. El generador requiere osmium, Shapely 2, NumPy y SciPy.

```
python scripts/atlas.py cache roads
python scripts/atlas.py cache
```

### Instalación y fotografías

El botón de instalación de ambos módulos abre la guía o el diálogo nativo. `scripts/pwa-build.mjs` prepara la lista de recursos y una versión por contenido para el servidor local y el de producción. El service worker recupera los recursos estáticos locales cuando falla la red y respeta las respuestas HTTP de autorización. Se conserva solo el último calendario GTFS procesado por operador y dentro de su vigencia. No se guardan en la caché de la PWA las teselas externas, las posiciones, las peticiones API ni las fotografías.

[La fuente municipal de tráfico](https://www.vitoria-gasteiz.org/wb021/was/contenidoAction.do?idioma=es&uid=u_664afc75_138db45b642__7ffd) actualiza las imágenes cada minuto. El visor consulta la cámara abierta con caché desactivada, compara la respuesta con la anterior y muestra la hora de consulta. Si la descarga falla conserva la última imagen válida con aviso. Un ejemplo es [Aguirrelanda y Portal de Arriaga](/?camara=CM06_ROI_4).

## Conexiones 2.3 y 2.4

`/conexiones.html` es un documento independiente que se abre desde el mapa y las dos estaciones. Las vistas de Bizkaia y Gipuzkoa admiten `?modo=bizkaia` y `?modo=gipuzkoa`. Se puede añadir `&buscar=Arrasate` o `&sentido=llegadas`. Las secciones `?seccion=night`, `?seccion=bux` y `?seccion=game` muestran respectivamente Gautxori, el servicio a demanda y los partidos.

El tablero comprueba horarios con los GTFS de La Unión, PESA y Alavabus de [Moveuskadi](https://opendata.euskadi.eus/transport/moveuskadi/data-index-gtfs.json) y con Renfe en dos trabajadores del navegador. La copia local tiene 15 fechas de validez y se actualiza al recibir los archivos actuales. La herramienta `node scripts/regions.mjs directorio YYYYMMDD` regenera las copias con gtfs_la_union.zip, gtfs_pesa.zip, gtfs_alavabus.zip y google_transit.zip. Se conserva el día de servicio de los viajes que cruzan medianoche. La estación usa los códigos municipales y solo incorpora un andén a una coincidencia inequívoca.

Los ajustes de [Renfe Data](https://data.renfe.com/es/dataset/horarios-viaje-alta-velocidad-larga-media-distancia) se cruzan con la referencia del viaje y la parada 11208. Se distinguen las estimaciones desde otra estación. El plan de acceso no se retrasa por una demora estimada. Los avisos de enlace funcionan con la pantalla abierta y la selección se transmite al mapa en la misma pestaña. Las alternativas interurbanas se buscan entre los servicios del día. El plan urbano comprueba el paso y las paradas de cada tramo, el tiempo de enlace a pie y la salida seleccionada.

En el visor se comparan la fuente municipal de TUVISA y Moveuskadi para cada viaje. La posición ha de encajar en el trazado y tener como máximo 90 segundos. Se descartan ajustes de más de tres minutos, así como horas futuras fuera de tolerancia. La simulación permanece separada. El BUX abre la reserva en el [servicio municipal](https://buxvitoria-gasteiz.com/). Los especiales de partido parten del patrón de TUVISA y son orientativos. Los encuentros conocidos se guardan en public/context.js y también se puede elegir fecha y hora manualmente.

## Fuentes y actualización

El navegador usa la hora de Europe/Madrid. Consulta Moveuskadi cada 30 segundos, distingue los puntos medidos de los vehículos interpolados y renueva los GTFS estáticos al cambiar el día. Si no obtiene datos actuales, se puede seguir explorando el horario de referencia. Los indicadores de tráfico, fotos, bicis y aparcamientos son independientes del reloj simulado.

Para actualizar también la copia de referencia, desde la raíz del proyecto en un entorno con Python, osmium y Shapely 2, ejecutar los comandos siguientes. Para los dos pasos de Python hay que guardar el [extracto del País Vasco de Geofabrik](https://download.geofabrik.de/europe/spain/pais-vasco-latest.osm.pbf) como `cache/pv.osm.pbf`.

```
node scripts/data.mjs cache
node scripts/snapshot.mjs cache
python scripts/city.py cache/pv.osm.pbf public/data/city.json
python scripts/streets.py cache/pv.osm.pbf public/data
python scripts/osm_extra.py cache/pv.osm.pbf cache/mob_osm.json
node scripts/mobility.mjs cache
node --test scripts/test.mjs scripts/plan-test.mjs scripts/assist-test.mjs
node scripts/build.mjs
```

Antes de sustituir la copia de referencia conviene revisar los cambios de identificadores, las ubicaciones de las paradas de taxi y los registros sin plazas disponibles. Los valores que faltan no deben interpretarse como disponibilidad cero.

- [Moveuskadi, Gobierno Vasco](https://opendata.euskadi.eus/transport/moveuskadi/) · GTFS y GTFS-RT de Euskotren y TUVISA.
- [Ayuntamiento de Vitoria-Gasteiz](https://www.vitoria-gasteiz.org/) · imágenes de tráfico, aforos y plazas de aparcamiento. Fuentes detalladas en el visor y en `scripts/data.mjs`.
- [MugiBIKE, GBFS de Fifteen](https://gbfs.partners.fifteen.eu/gbfs/2.2/vitoria/en/gbfs.json) · estaciones y estado del servicio.
- [© colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright) · base urbana, taxis, vías ciclistas y estacionamientos de bicicletas. Datos derivados bajo ODbL 1.0. Las alturas ausentes se aproximan y la cobertura del inventario puede ser parcial.


## Gasteiz 3D 2.1

`/#cabina` abre directamente el recorrido de muestra. El botón Cabina del mapa y las fichas de líneas y vehículos permiten acceder a la misma vista. Seleccionar una expedición en vivo mantiene su estimación, con correcciones GTFS-RT. Pausar, saltar, cambiar de línea, variar la velocidad o activar la conducción manual separa el recorrido del servicio real. El reloj de la cabina simulada y su avance físico son independientes del horario.

- El modelo de conducción sigue las distancias GTFS y limita la velocidad en curva. En manual se usan W / S, las flechas o pedales táctiles. El freno de aproximación permanece activo.
- Los perfiles gráficos y la iluminación se eligen en los ajustes de cabina. El mapa deja de redibujarse mientras la cabina está abierta. La cámara Three.js se proyecta en Canvas 2D con recorte de profundidad e índice espacial de fachadas. El mapa WebGL agrupa los once conjuntos de edificios singulares en una sola malla.
- La cartografía y los nombres de parada proceden de las fuentes del visor. Las fachadas, las alturas, los coches, los andenes, la anchura de las vías, los semáforos y el mobiliario son recreaciones estilizadas. Los coches y semáforos no representan el estado del tráfico. El visor no controla vehículos.
- `npm test` comprueba también conducción, transiciones de servicio, paradas omitidas, final de trayecto y proyecciones de día y noche.


## Gasteiz 3D 2.2

La cabina abre con luz automática. Para ver la llegada de día en simulación, usa `/?visita=lovaina#cabina`. La tarjeta de la próxima parada permite acercarse a una parada de la línea elegida. En Ajustes, Recorridos abre ocho vistas de la ciudad. El botón con el nombre de un edificio orienta la cámara hacia él y un segundo toque recupera la vista frontal.

### Cartografía y precisión

- [OpenStreetMap](https://www.openstreetmap.org/copyright) y extracto [Geofabrik del País Vasco](https://download.geofabrik.de/europe/spain/pais-vasco.html) del 26 de diciembre de 2026. Las vías, calles, andenes, carriles bici, cruces, señales, comercios y árboles del atlas son datos derivados de OSM bajo ODbL 1.0.
- [Catastro gráfico de Álava, Diputación Foral de Álava](https://catastroalava.tracasa.es/descargas/?lang=es). Municipio 059, división de altura. Las plantas sobre rasante se vinculan por solapamiento con las huellas de OSM. Hay 9.213 asociaciones antes de sustituir monumentos y 3.187 volúmenes suplementarios próximos a recorridos. Se estima la altura en metros y se simplifican contornos. Se excluyen del sitio los archivos catastrales de origen, los atributos administrativos y los identificadores de parcela.
- Se han ajustado al grafo 102 de 102 tramos de tranvía, 46 de 46 de BEI y 977 de 992 de autobús en los patrones geométricos de referencia, tras deduplicar trazados idénticos. Es una medida de cobertura del algoritmo. El carril, la anchura, los cambios de vía, el mobiliario y la posición pueden diferir de los reales. Los tramos sin ajuste o los nuevos trazados de Moveuskadi mantienen la geometría GTFS. La posición longitudinal y los avisos conservan las distancias GTFS. Se mantiene la cabina simplificada si falla la descarga del atlas.
- Las fachadas y el alumbrado son interpretaciones low-poly. Los semáforos y vehículos de ambientación no dan información vial en tiempo real. La reconstrucción está pensada para explorar la ciudad.

### Actualización del atlas

Preparación local opcional con Python 3, osmium, NumPy y Shapely 2.1 o posterior. Se ejecuta tras renovar las geometrías de `city.json` o `network.json`. Mantén los archivos de origen y los intermedios fuera de la raíz del sitio.

```sh
python scripts/cab-osm.py ../pais-vasco.osm.pbf ../extract.json
python scripts/cab-heights.py ../059_CatastroAlava.zip ../levels.json ../fill.json
python scripts/cab-atlas.py ../extract.json ../levels.json public/data/cab22.json ../fill.json
npm test
npm run build
```

El mapa no necesita descargar el atlas al arrancar. La cabina usa índices espaciales y dos resoluciones del pavimento. El siguiente sector se prepara en un trabajador local cuando el navegador admite OffscreenCanvas. El modo Ahorro reduce alcance y resolución.

## Vercel

El despliegue usa Node.js 24, sin dependencias externas de npm. El comando de vercel.json prepara los recursos estáticos y el service worker en dist. La función api/index.js sirve las rutas autorizadas en edge.js y transmite los ficheros GTFS por streaming. No requiere claves privadas.

En el mapa metropolitano se pueden combinar siete capas con las líneas de transporte.

## Inicio del mapa metropolitano

El proceso de compilación genera los paquetes de entrada desde los mismos calendarios que utiliza el planificador. Bilbao muestra las líneas de metro, el tramo común, el tranvía, C1, C2, C3 y los autobuses 77, 56 y 30. Donostia muestra el Topo T0 y T1, C1 y los autobuses 13, 28 y 5. El selector conserva los filtros de cada ciudad. Los enlaces con `lineas=principales`, `lineas=todas` o un grupo concreto se aplican temporalmente.

La geometría y los horarios secundarios se cargan por operador al activar líneas. El planificador sigue consultando toda la red. Los mapas con WebGL2 y OffscreenCanvas preparan la textura de calles en segundo plano. Los navegadores sin estas funciones conservan el modo compatible.

## Edificios, calles y monumentos

`public/data/urban-*.json` completa los edificios que faltan en la base de OpenStreetMap y dibuja el suelo urbano. Hay dos procedencias y cada fila lleva su marca:

- `c`: 3.194 volúmenes del Catastro de Álava incluidos en el atlas de la cabina. Solo en Vitoria-Gasteiz.
- `e`: manzanas estimadas. Se levantan únicamente junto a portales de OSM que no tienen edificio, entre calles, aceras y zonas verdes. La altura es la mediana del entorno. Su contorno no es una medición.

Portales sin edificio a menos de 9 m, antes y después:

| Ciudad | Portales | Antes | Ahora |
| --- | --- | --- | --- |
| Vitoria-Gasteiz | 13.459 | 2.007 | 161 |
| Bilbao y alrededores | 28.564 | 1.648 | 515 |
| Donostia y alrededores | 28.226 | 489 | 265 |

Con un extracto reciente de OSM conviene regenerar antes la base y comprobar los edificios definidos como relación, que son los que faltan. Después:

```sh
node scripts/urban-dump.mjs cache/urban
python scripts/urban.py cache/urban public/data
node --test scripts/urban-test.mjs
```

`public/data/names-*.json` contiene los ejes de las calles con nombre en las dos lenguas cuando constan. `public/street-names.js` los rotula sobre la calle, evita paradas, vehículos y paneles, y mantiene la posición al mover el mapa. Son datos derivados de OSM bajo ODbL 1.0.

`public/monuments.js` levanta los edificios singulares sobre su planta de OSM. La planta, la orientación y la posición son reales. Las torres, las alturas y la decoración son interpretaciones low-poly. Los grandes edificios de Vitoria están en `public/gasteiz.js`. Los pabellones y las plantas de Txagorritxu, Santiago y Consultas Externas salen del proyecto osoki3d, encajados sobre las huellas de OSM (en Consultas Externas coincide el 98 % de la superficie). La estación de autobuses, el Buesa Arena, Mendizorrotza y la estación de tren siguen su huella y fotografías públicas. Las parroquias exentas sin modelo propio reciben una versión genérica. Las notas de `public/place-notes.js` proceden de las webs de turismo y patrimonio de Euskadi, los ayuntamientos y la UNESCO.

Bilbao, Donostia y el monumento de la Virgen Blanca están en `public/kostaldea.js`. Guggenheim, Torre Iberdrola, Abando, Mercado de la Ribera, Kursaal y Miramar parten de su huella de OSM. San Mamés y Anoeta se orientan con el rectángulo del terreno de juego. Los puentes de María Cristina y la Zurriola y la barandilla de La Concha siguen el eje de la calle.

## Árboles, peatones, marquesinas y vehículos

`public/clearance.js` mide la distancia a la vía, la calzada, el camino, el agua y las paredes. Todo lo que se coloca en la calle consulta antes ese espacio.

- `public/data/street-*.bin` guarda los árboles ya colocados. En Vitoria-Gasteiz proceden de los 26.208 puntos del atlas de la cabina: se conservan 21.861, desplazados como máximo 3,2 m, y se descartan los que no tienen sitio. El resto, y todos los de Bilbao y Donostia, se reparten por el borde de parques y bosques y no son ejemplares reales. El fichero incluye además los 48 andenes de tranvía de OSM.
- Cada peatón camina por el tramo que tiene libre en ambos sentidos. En calles compartidas se aparta antes de que llegue un vehículo.
- Las marquesinas se apoyan en el andén real o junto al bordillo.
- `public/right-of-way.js` dibuja el tranvía y el tren sobre la vía cartografiada y los autobuses en su carril derecho. Solo cambia el dibujo: la lectura GPS, su hora y la distancia recorrida no se modifican. Una lectura alejada de su calle conserva sus coordenadas.

Para regenerar la capa tras cambiar el plano o los edificios:

```sh
node scripts/street.mjs
node --test scripts/street-test.mjs
```
