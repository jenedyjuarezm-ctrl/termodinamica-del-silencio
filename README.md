# Termodinámica del Silencio — La Resistencia de los Vatios

**Autora:** Jenedy Juárez · Ciencia de Datos Aplicada

Experiencia web narrativa e interactiva sobre la crisis eléctrica en Cuba y la respuesta ciudadana mediante energía solar (2020-2026). Es la pieza de *data storytelling* del proyecto de investigación cuyo pipeline y datos están en el repositorio [sistema-solar-cuba-mercado](https://github.com/jenedyjuarezm-ctrl/sistema-solar-cuba-mercado).

## Qué hace

- Recorrido por capas (scroll) con estética de terminal: el colapso de la generación, la paradoja de la eficiencia según la ONEI, el clima según NASA POWER, el mapa OSINT de instalaciones solares, los testimonios de los 32 encuestados y la inversión por sector.
- Gráficas interactivas (Chart.js), fondo de partículas 3D (Three.js), animaciones (GSAP) y música lofi generada en el navegador.
- Simulador de resiliencia: ajusta paneles (kWp) y batería (kWh) para ver si un sistema aguantaría un apagón de 12 horas.
- Terminal OSINT con comandos: `help`, `status`, `desclasificar`, `onei`, `clima [mes]` y `clear`.
- Simulación de apagón y sistema de «vatios» que se acumulan al interactuar.
- Registro anónimo de interacciones mediante Supabase (solo tipo de evento y fecha).

## Cómo ejecutarlo localmente

Es una página estática, sin paso de compilación. Desde la carpeta del repositorio:

```bash
python3 -m http.server 8000
```

Y abrir <http://localhost:8000/>. Necesita conexión a Internet para cargar las librerías desde CDN (Three.js, GSAP, Chart.js, Supabase) y las fuentes de Google Fonts.

## Estructura

- `index.html` — estructura y textos de la experiencia.
- `style.css` — estilos.
- `app.js` — lógica, gráficas, terminal, simulador y datos de la experiencia.
- `data/datos_web.json` — resumen reducido de algunos datos (metodología, paradoja, infraestructura, motivaciones).
- `Img/` — imágenes del proyecto.

## Fuentes de datos (según consta en la propia página)

- **ONEI** — Anuarios Estadísticos de Cuba (2023), capítulo de Minería y Energía: potencia instalada y generación 2020-2022.
- **NASA POWER** — irradiancia y temperatura mensuales (parámetros ALLSKY_SFC_SW_DWN, T2M, RH2M; coordenadas 23.13N, -82.38W).
- **OSINT / prensa** — registros de instalaciones solares tomados de medios como Granma, Trabajadores, ACN, CiberCuba, EFE y pv magazine.
- **Trabajo de campo propio** — 32 encuestas presenciales con validación fotográfica de equipos.

## ⚠️ Límites (importante)

- La mayor parte de los datos de la experiencia está escrita directamente en `app.js`; `data/datos_web.json` solo contiene un resumen parcial. Actualizar una cifra exige editar el código.
- El mapa OSINT es una **visualización ilustrativa**: los nodos se colocan en posiciones aleatorias y al tocarlos se muestra un registro elegido al azar de la lista interna. No es un mapa geográfico ni cada nodo está verificado uno a uno contra su fuente; los enlaces apuntan a la portada del medio citado, no a la noticia concreta.
- La muestra primaria (N=32) es no probabilística (bola de nieve) y hubo un 90% de negativa de datos por parte de centros estatales: los hallazgos son indicativos, no generalizaciones sobre toda Cuba.
- El contador de visitas y algunos textos de la interfaz son elementos narrativos de la experiencia, no métricas en vivo.
