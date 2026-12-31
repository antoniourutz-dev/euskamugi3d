# EuskaMugi 3D

Mapa interactivo de transporte público en Euskadi.

Esta versión independiente parte del trabajo de [EuskaMugi](https://github.com/antoniourutz-dev/euskamugi/tree/e21952e621156024a9f3c32fe7abe6f86cf264cf). Separa las posiciones publicadas por los operadores de los horarios de paso y reserva la animación ambiental para los peatones.

## Uso

La raíz abre Vitoria-Gasteiz en directo. También se puede acceder a Bilbao y Donostia desde el selector de ciudades. El botón de estado muestra la antigüedad de la última lectura y permite solicitar una actualización. En las paradas, los controles de cámara alternan entre el andén y su entorno.

- Solo se representan vehículos asociados a una observación reciente y válida del operador. El vehículo avanza visualmente por el trazado a partir de la velocidad publicada o calculada entre dos lecturas reales; es una estimación acotada a 45 segundos y una distancia máxima. El punto GPS conserva la última medición. Los vehículos parados no se hacen avanzar. La red de Gasteiz descarta lecturas de más de 90 segundos. En las demás redes se admiten hasta 100 segundos y hasta 180 para SIRI.
- Si falta la posición, se conservan trazados, horarios y avisos. Excepción explícita para los tranvías TG1/TG2 en Gasteiz: una previsión de paso de Euskotren reciente y asociada a un viaje activo crea un marcador ámbar «Est.» separado del GPS; no se muestran tranvías únicamente por horario. Las previsiones vencen tras 180 segundos y se descartan al cancelar el viaje.
- Las personas, las fachadas y el mobiliario son ilustrativos. Las paradas de taxi y bicis son puntos de servicio.
- La cobertura cambia según la línea y el operador. Los recursos de la aplicación se pueden guardar sin conexión. Las posiciones no se guardan en la caché.

## Desarrollo

Se necesita Node.js 22 o superior. Las bibliotecas de ejecución y sus licencias están incluidas en public/lib.

- `npm run dev` abre el servidor local de desarrollo.
- `npm test` comprueba la red, los datos, los itinerarios, los modelos y las reglas de posición.
- `npm run build` genera la web en dist. Vercel ejecuta la misma compilación y sirve la API desde api/index.js.

El archivo vercel.json configura el despliegue. Los recursos públicos de Moveuskadi, los operadores y los ayuntamientos se consultan desde el mismo dominio. El proyecto no requiere claves en el cliente.

## Procedencia

La documentación de las fuentes cartográficas, el modelo de horarios y las atribuciones del proyecto de partida se conserva en [ORIGEN.md](ORIGEN.md). Las vistas históricas mencionadas en esa documentación no forman parte del modo en directo.
