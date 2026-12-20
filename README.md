# Termodinámica del Silencio — La Resistencia de los Vatios

**Autora:** Jenedy Juárez · Ciencia de Datos Aplicada

Experiencia web narrativa e interactiva sobre la crisis eléctrica en Cuba y la respuesta ciudadana mediante energía solar (2020-2026). Es la pieza de *data storytelling* del proyecto de investigación cuyo pipeline y datos están en el repositorio [sistema-solar-cuba-mercado](https://github.com/jenedyjuarezm-ctrl/sistema-solar-cuba-mercado).

## Qué hace

- **Ruta guiada** que cose la experiencia: en el hero, «Empieza aquí» con tres caminos según intención y tiempo (la historia completa, recomendada; solo la calculadora; o jugar en la terminal), un mapa de las 12 capas en orden con qué descubrirás en cada una, tiempo estimado y progreso guardado en el navegador («Continuar donde ibas»), una frase puente al final de cada capa que lleva a la siguiente y un cierre del recorrido que invita a la calculadora, a los dos modos de la terminal y a compartir. Sin bloquear el scroll libre.
- Recorrido por capas (scroll) con estética de terminal: el colapso de la generación, la paradoja de la eficiencia según la ONEI, el clima según NASA POWER, el mapa OSINT de instalaciones solares, los testimonios de los 32 encuestados y la inversión por sector.
- Gráficas interactivas (Chart.js), fondo de partículas 3D (Three.js), animaciones (GSAP) y música lofi generada en el navegador.
- La paradoja ONEI se grafica indexada a 2020 = 100 (potencia instalada frente a generación), porque en valores crudos las escalas son incompatibles y la divergencia no se ve; el tooltip muestra también el valor registrado.
- Simulador de resiliencia: ajusta paneles (kWp) y batería (kWh) para ver si un sistema aguantaría un apagón de 12 horas.
- **Calculadora de autonomía** (capa 8.5): selecciona equipos esenciales con vatios editables, horas de apagón y supuestos visibles (pérdidas, descarga útil, margen, horas de sol pico, vatios por panel) y estima consumo (Wh), rango orientativo de batería (kWh) y de paneles (kWp y número de paneles).
- **Misión de rescate de datos** en la terminal OSINT (capa 9): como operadora de guardia durante el apagón, recupera 5 archivos de evidencia (`onei`, `nasa`, `osint`, `voces`, `trazabilidad`) antes de que la batería de la misión se agote. Cada archivo cuesta batería y se clava en un expediente con su hallazgo y su límite honesto; al completar se emite el **dossier de operadora** (PNG descargable, texto copiable o compartible) con rango según la batería sobrante. Comandos también por botones táctiles, progreso guardado en el navegador y, en modo tranquilo, sin cuenta atrás. La batería de la misión es separada del HUD de vatios (que solo suma vatios ganados explorando); cada evidencia suma vatios al HUD como recompensa. `help`, `estado`, `expediente`, `clima [mes]` y `clear` siguen disponibles y son gratis.
- **Turno de despacho**, segundo modo de la terminal (capa 9, selector de pestañas junto a la misión; cambiar de modo no pierde el progreso de ninguno): eres la despachadora una noche de 18:00 a 06:00, en 4 tramos, y repartes una energía insuficiente entre hospitales, bombeo de agua, barrios, industria y alumbrado con steppers y sliders táctiles. Entre tramos hay eventos (una planta sale de servicio, sube la demanda por calor, una planta vuelve parcialmente) que obligan a rehacer el reparto. **Es una simulación ilustrativa etiquetada como tal en la propia interfaz**: rondas, eventos y «unidades de energía (ilustrativas)» son un escenario para sentir el dilema, no datos de despacho reales ni cifras oficiales; lo documentado en la página es la generación en caída y los apagones largos. Sin puntuación de ganar/perder ni nota moral: al amanecer se emite un **parte de turno** descriptivo (PNG descargable, texto copiable o compartible) con cobertura media y horas de apagón repartidas por sector, y la reflexión de que con energía insuficiente no existe reparto que deje a todos encendidos. Progreso guardado en el navegador.
- Simulación de apagón y sistema de «vatios» que se acumulan al interactuar.
- Registro anónimo de interacciones mediante Supabase (solo tipo de evento y fecha).

## Cómo ejecutarlo localmente

Es una página estática, sin paso de compilación. Desde la carpeta del repositorio:

```bash
python3 -m http.server 8000
```

Y abrir <http://localhost:8000/>. Necesita conexión a Internet para cargar las librerías desde CDN (Three.js, GSAP, Chart.js, Supabase) y las fuentes de Google Fonts. Los datos y la calculadora son archivos locales cargados con `<script>` (sin `fetch`), así que también funcionan abriendo `index.html` en local (`file://`) y en GitHub Pages; solo las librerías CDN requieren red.

## Estructura

- `index.html` — estructura y textos de la experiencia (incluye meta description y OpenGraph).
- `style.css` — estilos.
- `app.js` — lógica, gráficas, terminal, simulador e interfaz de la calculadora. Consume los datos de `data/datos.js`.
- `data/datos.js` — **todos los datos de la experiencia** en una constante global `DATOS`, cada conjunto con su fuente y su estado (documentado, muestra N=32, OSINT, ilustrativo u orientativo). Se carga antes que `app.js`, sin `fetch`.
- `calculadora.js` — matemática de la calculadora de autonomía en funciones puras, sin DOM ni dependencias; testeable con Node.
- `clima-grafico.js` — configuración visual del gráfico climático NASA (gradientes, selección de mes, tooltip y anotación de extremos calculada desde `DATOS.climaNasa`), en funciones puras testeables; no modifica datos.
- `paradoja-grafico.js` — configuración visual de la paradoja ONEI indexada a 2020 = 100, en funciones puras testeables; no modifica datos.
- `mision-terminal.js` — lógica pura de la misión de rescate de datos (estado, comandos con sugerencia, coste/drenaje de batería, rangos, expediente, dossier en texto y persistencia validada); las evidencias se derivan de `DATOS` al recuperarse, sin cifras copiadas.
- `ruta-guiada.js` — lógica pura de la ruta guiada (caminos de entrada, capas en orden con puentes, progreso, siguiente capa y persistencia validada); no añade datos.
- `despacho-terminal.js` — lógica pura del turno de despacho (rondas/eventos ilustrativos, validación de presupuesto, consecuencias, acumulado, parte de turno en texto y persistencia validada); escenario ilustrativo, sin datos reales de despacho.
- `tests/` — tests de la calculadora, de la entrada/modo tranquilo, de los gráficos climático y de la paradoja, de la misión y el turno de despacho de la terminal, y de la ruta guiada. Ejecutar con `node --test tests/*.test.js` desde la raíz.
- `data/datos_web.json` — resumen reducido heredado (metodología, paradoja, infraestructura, motivaciones). **La página ya no lo consume** y algunas de sus series no coinciden con las de `data/datos.js` (p. ej. su paradoja cubre 2020-2026 en porcentajes); queda pendiente reconciliarlo o retirarlo, sin tocar cifras a ciegas.
- `Img/` — imágenes del proyecto.

## Calculadora de autonomía: fórmula y supuestos

- Consumo (Wh) = Σ (vatios × cantidad) de los equipos seleccionados × horas de apagón.
- Energía que debe entregar la batería = consumo / (1 − pérdidas/100).
- Capacidad nominal de batería (kWh) = esa energía / 1000 / (descarga útil/100).
- Paneles (kWp) = energía a reponer (kWh) / horas de sol pico; el número de paneles redondea hacia arriba según los vatios por panel indicados.
- El resultado se da como rango: valor calculado – valor × (1 + margen/100).

Ejemplo con los valores por defecto (refrigerador 150 W + ventilador 60 W + luces LED 40 W + router 10 W + carga de teléfonos 15 W = 275 W; 12 h; pérdidas 20 %; descarga útil 80 %; margen 25 %; 4,5 h de sol pico; paneles de 550 Wp): consumo 3 300 Wh, energía a entregar 4 125 Wh, batería orientativa de **5,16 – 6,45 kWh** y paneles de **0,92 – 1,15 kWp** (2 – 3 paneles).

Los vatios por defecto de cada equipo son **orientativos y editables**, no datos medidos del proyecto. La calculadora supone consumo constante durante todo el apagón y no modela picos de arranque, ciclos reales, nubosidad, orientación/sombra ni envejecimiento de la batería; tampoco dimensiona el inversor. Es una estimación para planificar: **no sustituye a un instalador cualificado ni es asesoría eléctrica**.

## Fuentes de datos (según consta en la propia página)

- **ONEI** — Anuarios Estadísticos de Cuba (2023), capítulo de Minería y Energía: potencia instalada y generación 2020-2022.
- **NASA POWER** — irradiancia y temperatura mensuales (parámetros ALLSKY_SFC_SW_DWN, T2M, RH2M; coordenadas 23.13N, -82.38W).
- **OSINT / prensa** — registros de instalaciones solares tomados de medios como Granma, Trabajadores, ACN, CiberCuba, EFE y pv magazine.
- **Trabajo de campo propio** — 32 encuestas presenciales con validación fotográfica de equipos.

La fuente y el estado de cada conjunto también están declarados dentro de `data/datos.js`, junto a los datos.

## ⚠️ Límites (importante)

- El mapa OSINT etiqueta en la propia interfaz qué es dato y qué es ilustración: cada nodo corresponde a un registro fijo de la lista interna de 64 registros (documentados en prensa según el proyecto), pero su **posición en pantalla es ilustrativa y aleatoria**, no su ubicación geográfica. Los enlaces de cada ficha apuntan a la portada del medio citado, no a la noticia concreta, así que la verificación registro a registro sigue pendiente.
- La muestra primaria (N=32) es no probabilística (bola de nieve) y hubo un 90% de negativa de datos por parte de centros estatales: los hallazgos son indicativos, no generalizaciones sobre toda Cuba.
- El contador de visitas y algunos textos de la interfaz son elementos narrativos de la experiencia, no métricas en vivo.
- `data/datos_web.json` es un resumen heredado que la página no consume y que no coincide en todo con `data/datos.js`; pendiente de reconciliar.

## Supabase: revisar políticas RLS

`app.js` incluye la clave *publishable* (anónima) de Supabase, que por diseño viaja en el cliente y es pública: la seguridad no depende de ocultarla, sino de las políticas **RLS (Row Level Security)** de la tabla `interactions`. Pendiente de revisar en el panel de Supabase que RLS esté activado y que el rol anónimo solo pueda **insertar** filas (sin `SELECT`, `UPDATE` ni `DELETE`), para que nadie pueda leer ni alterar los registros usando esa clave.
