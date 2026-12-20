// CONFIGURACIÓN
const SUPABASE_URL = 'https://jntyotrddlrzccoauram.supabase.co';
const SUPABASE_KEY = 'sb_publishable_H8uhN5DbCWLslwo4uJlDuw_jdAjE67K';
let supabaseClient = null;
try { if (typeof supabase !== 'undefined') supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY); } catch(e) {}

async function logInteraction(type) {
    if (!supabaseClient) return;
    try { await supabaseClient.from('interactions').insert([{ event_type: type, created_at: new Date().toISOString() }]); } catch(e) {}
}

// VATIOS Y AUDIO
let currentWatts = 0;
function addWatts(amount) {
    try {
        currentWatts += amount; if (currentWatts > 100) currentWatts = 100;
        const countEl = document.getElementById('watts-count'), fillEl = document.getElementById('watts-fill');
        if (countEl) countEl.textContent = currentWatts;
        if (fillEl) fillEl.style.width = `${currentWatts}%`;
    } catch(e) {}
}

// INTENSIDAD (experiencia.js, local). Si ese archivo fallara, se usa un
// respaldo mínimo: sin modo tranquilo y respetando el sistema. Ninguna
// capa depende de GSAP (se carga por CDN pero no se usa) y Three.js /
// Chart.js se consultan siempre con typeof antes de tocarlos.
const experiencia = (typeof window !== 'undefined' && window.TermodinamicaExperiencia) || {
    esTranquilo: () => false,
    movimientoReducido: () => typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    alCambiar: () => {}
};
const hayDatos = typeof DATOS !== 'undefined' && !!DATOS;
let fondoApi = null;       // partículas Three.js (si el CDN cargó)
let typewriterApi = null;  // testimonios

const musicBtn = document.getElementById('music-toggle');
let audioCtx = null, isPlaying = false, intervaloAudio = null;
let reanudarAudioAlVolver = false, sonabaAntesDelApagon = false;

function detenerAudio() {
    try { if (audioCtx && isPlaying) audioCtx.suspend(); } catch(e) {}
    isPlaying = false;
    if (musicBtn) {
        musicBtn.classList.remove('playing');
        if (!experiencia.esTranquilo()) musicBtn.setAttribute('aria-label', 'Activar sonido');
    }
}
function reanudarAudio() {
    if (!audioCtx || experiencia.esTranquilo()) return false;
    try { audioCtx.resume(); } catch(e) { return false; }
    isPlaying = true;
    if (musicBtn) { musicBtn.classList.add('playing'); musicBtn.setAttribute('aria-label', 'Pausar sonido'); }
    return true;
}
function playLofi() {
    try {
        const ConstructorAudio = window.AudioContext || window.webkitAudioContext;
        if (!ConstructorAudio) return false;
        audioCtx = new ConstructorAudio();
        const filter = audioCtx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 800; filter.connect(audioCtx.destination);
        intervaloAudio = setInterval(() => {
            if (!isPlaying || document.hidden || experiencia.esTranquilo()) return;
            const now = audioCtx.currentTime, osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
            osc.type = 'triangle'; osc.frequency.setValueAtTime([261.63,293.66,329.63,392,440][Math.floor(Math.random()*5)], now);
            gain.gain.setValueAtTime(0, now); gain.gain.linearRampToValueAtTime(0.03, now + 0.05); gain.gain.exponentialRampToValueAtTime(0.001, now + 2);
            osc.connect(gain); gain.connect(filter); osc.start(now); osc.stop(now + 2);
        }, 1500);
        return true;
    } catch(e) { audioCtx = null; return false; }
}
if (musicBtn) musicBtn.addEventListener('click', () => {
    if (experiencia.esTranquilo()) return; // modo tranquilo: sin sonido
    try {
        if (!audioCtx) {
            if (playLofi()) { isPlaying = true; musicBtn.classList.add('playing'); musicBtn.setAttribute('aria-label', 'Pausar sonido'); addWatts(5); }
        }
        else if (isPlaying) detenerAudio();
        else reanudarAudio();
    } catch(e) {}
});

// Cambiar la intensidad en cualquier momento: corta el sonido si toca y
// ajusta las capas pesadas sin recargar la página.
experiencia.alCambiar(() => {
    if (experiencia.esTranquilo()) {
        reanudarAudioAlVolver = false;
        sonabaAntesDelApagon = false;
        detenerAudio();
    }
    if (fondoApi) fondoApi.actualizar();
    if (typewriterApi) typewriterApi.actualizar();
});

// Pestaña oculta: pausa de animaciones pesadas y del audio; al volver,
// solo se reanuda lo que estaba sonando/animándose y sigue permitido.
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        if (isPlaying) { reanudarAudioAlVolver = true; detenerAudio(); }
        if (fondoApi) fondoApi.detener();
        if (typewriterApi) typewriterApi.pausar();
    } else {
        if (fondoApi) fondoApi.actualizar();
        if (typewriterApi) typewriterApi.actualizar();
        const overlay = document.getElementById('blackout-overlay');
        const apagonActivo = overlay && !overlay.classList.contains('hidden');
        if (reanudarAudioAlVolver && !apagonActivo) reanudarAudio();
        reanudarAudioAlVolver = false;
    }
});

// INICIALIZACIÓN
document.addEventListener('DOMContentLoaded', () => {
    // Cada capa va aislada: si un CDN cae o una capa falla, el resto
    // (en especial la calculadora local) sigue funcionando.
    const seguro = (nombre, fn) => {
        try { fn(); } catch(e) { if (typeof console !== 'undefined') console.warn('Capa no disponible: ' + nombre, e); }
    };

    seguro('contador', () => {
        const countElement = document.getElementById('view-count');
        if (countElement && hayDatos) countElement.textContent = DATOS.interfaz.contadorVistas;
    });

    // 3D (Three.js por CDN: si cae, queda el degradado CSS del fondo)
    seguro('fondo 3D', () => {
        const container = document.getElementById('canvas-container');
        if (!container || typeof THREE === 'undefined') return;
        const TOTAL_PARTICULAS = 2000, PARTICULAS_TRANQUILAS = 350;
        const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(75, innerWidth/innerHeight, 0.1, 1000);
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); renderer.setSize(innerWidth, innerHeight);
        if (renderer.domElement && renderer.domElement.setAttribute) renderer.domElement.setAttribute('aria-hidden', 'true');
        container.appendChild(renderer.domElement);
        const geo = new THREE.BufferGeometry(), pos = new Float32Array(TOTAL_PARTICULAS * 3);
        for (let k = 0; k < pos.length; k++) pos[k] = (Math.random() - 0.5) * 25;
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const material = new THREE.PointsMaterial({ size: 0.04, color: 0xff8c00, transparent: true, opacity: 0.6 });
        const mesh = new THREE.Points(geo, material);
        scene.add(mesh); camera.position.z = 5;

        let raf = null;
        const renderizar = () => { try { renderer.render(scene, camera); } catch(e) {} };
        const detener = () => { if (raf !== null) { cancelAnimationFrame(raf); raf = null; } };
        const paso = () => {
            raf = null;
            if (experiencia.movimientoReducido() || document.hidden) return;
            mesh.rotation.y += 0.001;
            renderizar();
            raf = requestAnimationFrame(paso);
        };
        const actualizar = () => {
            const reducido = experiencia.movimientoReducido();
            // Menos partículas visibles en modo tranquilo / movimiento
            // reducido, sin recrear la geometría al cambiar de modo.
            if (typeof geo.setDrawRange === 'function') {
                geo.setDrawRange(0, reducido ? PARTICULAS_TRANQUILAS : TOTAL_PARTICULAS);
            }
            material.opacity = reducido ? 0.35 : 0.6;
            if (reducido || document.hidden) { detener(); renderizar(); } // un fotograma quieto
            else if (raf === null) raf = requestAnimationFrame(paso);
        };
        fondoApi = { actualizar, detener };
        window.addEventListener('resize', () => {
            try {
                camera.aspect = innerWidth / innerHeight;
                camera.updateProjectionMatrix();
                renderer.setSize(innerWidth, innerHeight);
                if (raf === null) renderizar();
            } catch(e) {}
        }, { passive: true });
        actualizar();
    });

    // GRÁFICAS (Chart.js por CDN: cada una aislada; sin CDN se avisa en
    // su hueco y el texto de la sección sigue contando lo mismo)
    seguro('gráficas', () => {
        const animacion = (experiencia.movimientoReducido() || experiencia.esTranquilo()) ? false : { duration: 700, easing: 'easeOutQuart' };
        const avisarSinGrafica = (canvas) => {
            const envoltorio = canvas && canvas.parentElement;
            if (!envoltorio || typeof document.createElement !== 'function') return;
            if (envoltorio.querySelector && envoltorio.querySelector('.grafica-no-disponible')) return;
            const nota = document.createElement('p');
            nota.className = 'grafica-no-disponible';
            nota.textContent = 'Gráfica no disponible sin conexión; el texto de esta sección resume los datos.';
            envoltorio.appendChild(nota);
        };
        const crearGrafica = (id, configuracion) => {
            const ctx = document.getElementById(id);
            if (!ctx) return null;
            if (typeof Chart === 'undefined') { avisarSinGrafica(ctx); return null; }
            try { return new Chart(ctx, configuracion); }
            catch(e) { avisarSinGrafica(ctx); return null; }
        };
        if (!hayDatos) return;

        // Paradoja ONEI indexada a 2020 = 100 (paradoja-grafico.js):
        // en crudo las escalas son incompatibles y la divergencia no se ve.
        const hayGraficoParadoja = typeof GraficoParadoja !== 'undefined' && !!GraficoParadoja;
        if (hayGraficoParadoja) {
            crearGrafica('paradoxChart', GraficoParadoja.crearConfiguracion(DATOS.paradojaOnei, animacion));
            const leyendaParadoja = document.getElementById('paradoja-leyenda');
            if (leyendaParadoja && typeof document.createElement === 'function') {
                GraficoParadoja.preparar(DATOS.paradojaOnei).forEach((serie) => {
                    const chip = document.createElement('div');
                    chip.className = 'paradoja-chip';
                    if (chip.style && typeof chip.style.setProperty === 'function') chip.style.setProperty('--chip-color', serie.color);
                    const nombre = document.createElement('span');
                    nombre.className = 'paradoja-chip-nombre';
                    const linea = document.createElement('span');
                    linea.className = 'paradoja-chip-linea';
                    linea.setAttribute('aria-hidden', 'true');
                    nombre.appendChild(linea);
                    const textoNombre = document.createElement('span');
                    textoNombre.textContent = serie.corto;
                    nombre.appendChild(textoNombre);
                    const variacion = document.createElement('strong');
                    variacion.className = 'paradoja-chip-variacion';
                    variacion.textContent = GraficoParadoja.formatearVariacion(serie.variacion);
                    const detalle = document.createElement('span');
                    detalle.className = 'paradoja-chip-detalle';
                    detalle.textContent = `${DATOS.paradojaOnei.anios[0]} → ${DATOS.paradojaOnei.anios[DATOS.paradojaOnei.anios.length - 1]}`;
                    chip.appendChild(nombre);
                    chip.appendChild(variacion);
                    chip.appendChild(detalle);
                    leyendaParadoja.appendChild(chip);
                });
            }
            const anotacionParadoja = document.getElementById('paradoja-anotacion');
            if (anotacionParadoja) anotacionParadoja.textContent = GraficoParadoja.anotacion(DATOS.paradojaOnei);
        } else {
            avisarSinGrafica(document.getElementById('paradoxChart'));
        }

        const mesesClima = DATOS.climaNasa.meses;
        const irr = mesesClima.map(m => m.irradiancia), temp = mesesClima.map(m => m.temperatura);
        let mesSeleccionado = 6;
        const hayGraficoClima = typeof GraficoClima !== 'undefined' && !!GraficoClima;
        const nasaChart = hayGraficoClima
            ? crearGrafica('nasaChart', GraficoClima.crearConfiguracion(mesesClima, () => mesSeleccionado, animacion))
            : (avisarSinGrafica(document.getElementById('nasaChart')), null);
        const anotacionClima = document.getElementById('clima-anotacion');
        if (anotacionClima && hayGraficoClima) anotacionClima.textContent = GraficoClima.anotacion(mesesClima);
        // El control de meses funciona aunque Chart.js no haya cargado:
        // tarjetas, slider y anotación se actualizan igual.
        const slider = document.getElementById('month-slider');
        const actualizarClima = (i) => {
            if (!mesesClima[i]) return;
            mesSeleccionado = i;
            const fmt = hayGraficoClima ? GraficoClima.formatear : (n) => Number(n).toFixed(1);
            if (document.getElementById('irradiancia-val')) document.getElementById('irradiancia-val').textContent = fmt(irr[i]);
            if (document.getElementById('temp-val')) document.getElementById('temp-val').textContent = fmt(temp[i]);
            if (document.getElementById('month-name')) document.getElementById('month-name').textContent = mesesClima[i].nombre;
            const perdida = hayGraficoClima ? GraficoClima.perdidaEficiencia(temp[i]) : (temp[i] > 25 ? -Math.round((temp[i] - 25) * 1.5) : 0);
            if (document.getElementById('loss-percent')) document.getElementById('loss-percent').textContent = `${perdida}%`;
            if (slider) {
                if (slider.style && typeof slider.style.setProperty === 'function') slider.style.setProperty('--progreso', `${(i / (mesesClima.length - 1)) * 100}%`);
                slider.setAttribute('aria-valuetext', mesesClima[i].nombre);
            }
            if (nasaChart) nasaChart.update('none');
        };
        actualizarClima(slider ? parseInt(slider.value, 10) || 0 : mesSeleccionado);
        if (slider) slider.addEventListener('input', (e) => {
            actualizarClima(parseInt(e.target.value, 10));
            addWatts(2);
        });

        crearGrafica('sectorChart', { type: 'bar', data: { labels: DATOS.inversionPorSector.sectores.map(x => x.etiqueta), datasets: [{ label: 'kWp', data: DATOS.inversionPorSector.sectores.map(x => x.kwp), backgroundColor: ['#10b981', '#ef4444', '#a855f7'] }] }, options: { responsive: true, maintainAspectRatio: false, animation: animacion, plugins: { legend: { display: false } } } });

        crearGrafica('motivationChart', { type: 'bar', data: { labels: DATOS.motivaciones.menciones.map(x => x.etiqueta), datasets: [{ label: 'N=' + DATOS.motivaciones.n, data: DATOS.motivaciones.menciones.map(x => x.menciones), backgroundColor: ['#ef4444', '#3b82f6', '#10b981'] }] }, options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, animation: animacion, plugins: { legend: { display: false } } } });
    });

    seguro('mapa OSINT', () => {
      // OSINT
      const holo = document.getElementById('hologram-container'), info = document.getElementById('osint-info');
      if(holo && info && hayDatos) {
          info.innerHTML = "SISTEMA EN ESPERA... Toca un nodo.";
          // Un nodo por registro de la lista OSINT (64). El registro de cada
          // nodo es fijo; solo su posición en pantalla es ilustrativa y
          // aleatoria, y así se etiqueta en la leyenda y en cada ficha.
          DATOS.osint.registros.forEach((r) => {
              const node = document.createElement('button');
              node.type = 'button';
              node.className = 'holo-node holo-node-registro';
              node.style.left = `${Math.random() * 85 + 5}%`;
              node.style.top = `${Math.random() * 85 + 5}%`;
              node.setAttribute('aria-label', `Registro OSINT: ${r.nombre}, ${r.lugar}. Posición ilustrativa, no geográfica.`);
              node.title = `${r.nombre} — registro OSINT (posición ilustrativa)`;
              const interactuar = (e) => {
                  if (e) e.preventDefault();
                  info.innerHTML = `<div style="text-align: left; padding: 5px;"><div style="color: #00ff00; font-weight: bold;">⚡ ${r.nombre}</div><div style="color: #aaa; font-size: 0.85em; margin-bottom: 8px;">📍 ${r.lugar}</div><div class="osint-badges"><span class="osint-badge osint-badge-registro">Registro OSINT (lista interna, prensa)</span><span class="osint-badge osint-badge-ilustrativo">Posición ilustrativa — no es su ubicación</span></div><a href="${r.fuenteUrl}" target="_blank" rel="noopener noreferrer" style="color: #00bfff; text-decoration: none; border-bottom: 1px dashed #00bfff; font-size: 0.85em;">[ 🔗 PORTADA DEL MEDIO CITADO ]</a></div>`;
                  addWatts(3);
              };
              node.addEventListener('mouseenter', interactuar);
              node.addEventListener('focus', interactuar);
              node.addEventListener('touchstart', interactuar, {passive: false});
              node.addEventListener('click', interactuar);
              holo.appendChild(node);
          });
      }
    });
    seguro('simulador', () => {
      // SIMULADOR
      const simK = document.getElementById('sim-kwp'), simB = document.getElementById('sim-bat'), simS = document.getElementById('sim-status'), simD = document.getElementById('sim-desc');
      function updateSim() {
          if(!simK || !simB || !simS || !simD) return;
          const k = parseFloat(simK.value), b = parseFloat(simB.value);
          if(document.getElementById('sim-kwp-text')) document.getElementById('sim-kwp-text').textContent = `${k.toFixed(1)} kWp`;
          if(document.getElementById('sim-bat-text')) document.getElementById('sim-bat-text').textContent = `${b.toFixed(0)} kWh`;
          if (b < 3) { simS.textContent = "SISTEMA INSUFICIENTE"; simS.style.color = "#ef4444"; simD.textContent = "No podrás mantener la nevera encendida durante la noche."; }
          else if (b >= 3 && b < 8) { simS.textContent = "SISTEMA BÁSICO"; simS.style.color = "#eab308"; simD.textContent = "Podrás mantener la nevera y luces LED durante 12 horas."; }
          else { simS.textContent = "SISTEMA RESILIENTE"; simS.style.color = "#10b981"; simD.textContent = "Independencia energética total. Nevera, luces e internet."; }
      }
      if(simK && simB) { simK.addEventListener('input', updateSim); simB.addEventListener('input', updateSim); updateSim(); }
    });
    seguro('calculadora', () => {
      // CALCULADORA DE AUTONOMÍA (capa 8.5)
      // La matemática vive en calculadora.js (funciones puras testeadas);
      // aquí solo se construye el formulario desde DATOS.calculadora y se
      // muestran los resultados. Los valores por defecto son orientativos.
      const calcForm = document.getElementById('calc-equipos');
      const calcResultados = document.getElementById('calc-resultados');
      if (calcForm && calcResultados && hayDatos && typeof CalculadoraAutonomia !== 'undefined') {
          const fmt = (n, dec) => n.toLocaleString('es-ES', { minimumFractionDigits: dec, maximumFractionDigits: dec });
          DATOS.calculadora.equipos.forEach((equipo) => {
              const fila = document.createElement('div');
              fila.className = 'calc-equipo';
              fila.innerHTML =
                  '<label class="calc-equipo-nombre" for="calc-sel-' + equipo.id + '">' +
                  '<input type="checkbox" id="calc-sel-' + equipo.id + '" data-calc-sel="' + equipo.id + '"' + (equipo.seleccionado ? ' checked' : '') + '> ' + equipo.nombre + '</label>' +
                  '<label class="calc-campo">Vatios (W) <input type="number" id="calc-w-' + equipo.id + '" data-calc-w="' + equipo.id + '" min="0" step="1" value="' + equipo.watts + '" aria-label="Vatios de ' + equipo.nombre + '"></label>' +
                  '<label class="calc-campo">Cantidad <input type="number" id="calc-cant-' + equipo.id + '" data-calc-cant="' + equipo.id + '" min="0" step="1" value="' + equipo.cantidad + '" aria-label="Cantidad de ' + equipo.nombre + '"></label>';
              calcForm.appendChild(fila);
          });
          const params = DATOS.calculadora.parametros;
          const camposParam = {
              'calc-horas': params.horasApagon,
              'calc-perdidas': params.perdidasPct,
              'calc-descarga': params.descargaUtilPct,
              'calc-margen': params.margenPct,
              'calc-sol': params.horasSolPico,
              'calc-panel-w': params.wattsPorPanel
          };
          Object.keys(camposParam).forEach((id) => {
              const el = document.getElementById(id);
              if (el) el.value = camposParam[id];
          });
          const leerNumero = (id) => parseFloat(document.getElementById(id).value);
          function actualizarCalculadora() {
              try {
                  const equipos = DATOS.calculadora.equipos.map((equipo) => ({
                      nombre: equipo.nombre,
                      seleccionado: document.querySelector('[data-calc-sel="' + equipo.id + '"]').checked,
                      watts: parseFloat(document.querySelector('[data-calc-w="' + equipo.id + '"]').value),
                      cantidad: parseFloat(document.querySelector('[data-calc-cant="' + equipo.id + '"]').value)
                  }));
                  const r = CalculadoraAutonomia.calcularAutonomia({
                      equipos,
                      horasApagon: leerNumero('calc-horas'),
                      perdidasPct: leerNumero('calc-perdidas'),
                      descargaUtilPct: leerNumero('calc-descarga'),
                      margenPct: leerNumero('calc-margen'),
                      horasSolPico: leerNumero('calc-sol'),
                      wattsPorPanel: leerNumero('calc-panel-w')
                  });
                  if (r.potenciaSeleccionadaW === 0) {
                      calcResultados.innerHTML = '<p>Selecciona al menos un equipo para calcular tu autonomía.</p>';
                      return;
                  }
                  calcResultados.innerHTML =
                      '<ul class="calc-resultados-lista">' +
                      '<li>Potencia simultánea seleccionada: <strong>' + fmt(r.potenciaSeleccionadaW, 0) + ' W</strong></li>' +
                      '<li>Consumo durante el apagón: <strong>' + fmt(r.consumoWh, 0) + ' Wh</strong></li>' +
                      '<li>Energía que debe entregar la batería (con las pérdidas declaradas): <strong>' + fmt(r.energiaAExtraerWh, 0) + ' Wh</strong></li>' +
                      '<li>Batería orientativa: <strong>' + fmt(r.bateriaKwh.minimo, 2) + ' – ' + fmt(r.bateriaKwh.maximo, 2) + ' kWh</strong> nominales</li>' +
                      '<li>Paneles orientativos: <strong>' + fmt(r.panelesKwp.minimo, 2) + ' – ' + fmt(r.panelesKwp.maximo, 2) + ' kWp</strong> (' + r.numeroPaneles.minimo + ' – ' + r.numeroPaneles.maximo + ' paneles del tamaño indicado)</li>' +
                      '</ul>';
              } catch (e) {
                  calcResultados.innerHTML = '<p role="alert">Revisa los valores: ' + e.message + '</p>';
              }
          }
          document.querySelectorAll('#calculadora-section input').forEach((el) => {
              el.addEventListener('input', actualizarCalculadora);
              el.addEventListener('change', actualizarCalculadora);
          });
          const calcBtn = document.getElementById('calc-btn');
          if (calcBtn) calcBtn.addEventListener('click', () => { actualizarCalculadora(); addWatts(3); });
          actualizarCalculadora();
      }
      else if (calcResultados) {
          calcResultados.innerHTML = '<p>La calculadora no pudo cargar sus datos locales. Recarga la página para intentarlo de nuevo.</p>';
      }
    });

    seguro('terminal', () => {
      // TERMINAL · MISIÓN DE RESCATE DE DATOS (lógica pura en
      // mision-terminal.js). La batería de la misión es separada del HUD
      // de vatios: ese contador solo suma vatios ganados explorando y
      // gastarlos castigaría explorar. Aquí cada evidencia suma vatios
      // al HUD como recompensa y la misión gasta su propia batería.
      const tIn = document.getElementById('terminal-input');
      const tOut = document.getElementById('terminal-output');
      const tCont = document.getElementById('terminal-contenedor');
      if (!tIn || !tOut) return;
      if (!hayDatos || typeof MisionTerminal === 'undefined') {
          tOut.textContent = 'SISTEMA v3.0 — [!] Datos locales no disponibles: la misión no puede empezar. Recarga la página.';
          return;
      }
      const M = MisionTerminal;
      const el = (id) => document.getElementById(id);
      const bateriaValor = el('mision-bateria-valor');
      const bateriaBarra = el('mision-bateria-barra');
      const bateriaRelleno = el('mision-bateria-relleno');
      const estadoEl = el('mision-estado');
      const btnIniciar = el('mision-iniciar');
      const btnReiniciar = el('mision-reiniciar');
      const chipsEl = el('mision-chips');
      const expedienteEl = el('mision-expediente-lista');
      const dossierEl = el('mision-dossier');
      const dossierResumen = el('mision-dossier-resumen');
      const dossierAviso = el('mision-dossier-aviso');

      // Persistencia con degradación a memoria si localStorage falla.
      const memoria = {};
      const almacen = {
          getItem: (clave) => {
              try { return window.localStorage.getItem(clave); }
              catch (e) { return Object.prototype.hasOwnProperty.call(memoria, clave) ? memoria[clave] : null; }
          },
          setItem: (clave, valor) => {
              memoria[clave] = valor;
              try { window.localStorage.setItem(clave, valor); } catch (e) {}
          }
      };

      let estado = M.deserializar(almacen.getItem(M.CLAVE_ALMACEN));
      let enCurso = false; // el drenaje solo corre tras pulsar iniciar/continuar
      let segundosAcumulados = 0;

      const guardar = () => almacen.setItem(M.CLAVE_ALMACEN, M.serializar(estado));
      const tranquilo = () => experiencia.esTranquilo() || experiencia.movimientoReducido();

      function imprimir(lineas, clase) {
          (lineas || []).forEach((texto) => {
              const div = document.createElement('div');
              div.className = 'terminal-linea' + (clase ? ' ' + clase : '');
              div.textContent = texto;
              tOut.appendChild(div);
          });
          if (tCont) tCont.scrollTop = tCont.scrollHeight;
      }

      function pintarExpediente() {
          if (!expedienteEl) return;
          expedienteEl.innerHTML = '';
          M.ARCHIVOS.forEach((archivo) => {
              const li = document.createElement('li');
              if (estado.evidencias.includes(archivo.id)) {
                  li.className = 'recuperada';
                  li.textContent = '✓ ' + archivo.titulo + ' — ' + archivo.construir(DATOS).resumen;
              } else {
                  li.textContent = '· ' + archivo.titulo + ' — pendiente (comando: ' + archivo.comando + ')';
              }
              expedienteEl.appendChild(li);
          });
      }

      function pintarChips() {
          if (!chipsEl) return;
          chipsEl.innerHTML = '';
          const comandos = M.ARCHIVOS.map((a) => ({
              texto: a.comando,
              etiqueta: (estado.evidencias.includes(a.id) ? '✓ ' : '') + a.comando,
              recuperado: estado.evidencias.includes(a.id),
              titulo: a.titulo
          })).concat([
              { texto: 'help', etiqueta: 'help', titulo: 'Lista de comandos' },
              { texto: 'estado', etiqueta: 'estado', titulo: 'Batería y progreso' },
              { texto: 'expediente', etiqueta: 'expediente', titulo: 'Evidencias recuperadas' }
          ]);
          comandos.forEach((comando) => {
              const boton = document.createElement('button');
              boton.type = 'button';
              boton.className = 'mision-chip' + (comando.recuperado ? ' recuperado' : '');
              boton.textContent = comando.etiqueta;
              boton.setAttribute('aria-label', 'Comando ' + comando.texto + ': ' + comando.titulo
                  + (comando.recuperado ? ' (ya recuperado; releer es gratis)' : ''));
              boton.addEventListener('click', () => ejecutar(comando.texto));
              chipsEl.appendChild(boton);
          });
      }

      function pintar() {
          const bateria = Math.round(estado.bateria);
          if (bateriaValor) bateriaValor.textContent = bateria + ' %';
          if (bateriaRelleno) bateriaRelleno.style.width = bateria + '%';
          if (bateriaBarra) {
              bateriaBarra.setAttribute('aria-valuenow', String(bateria));
              bateriaBarra.classList.toggle('bateria-media', bateria <= 50 && bateria > 25);
              bateriaBarra.classList.toggle('bateria-baja', bateria <= 25);
          }
          if (estadoEl) {
              const faseTexto = {
                  'sin-iniciar': 'Misión sin iniciar',
                  activa: enCurso ? 'Misión en curso' : 'Misión en pausa (pulsa Continuar)',
                  apagada: 'Terminal apagada · lo aprendido se conserva',
                  completada: 'Misión completada ★'
              }[estado.fase];
              estadoEl.textContent = faseTexto + ' · Evidencias: ' + estado.evidencias.length + '/' + M.ARCHIVOS.length
                  + (estado.reintentos ? ' · Reintentos: ' + estado.reintentos : '')
                  + (estado.mejorRango ? ' · Mejor rango: ' + estado.mejorRango : '')
                  + (tranquilo() && estado.fase === 'activa' ? ' · Modo tranquilo: sin cuenta atrás' : '');
          }
          if (btnIniciar) {
              btnIniciar.textContent = estado.fase === 'apagada' ? '⚡ Reintentar (batería de emergencia)'
                  : estado.fase === 'completada' ? '★ Misión completada'
                  : estado.fase === 'activa' ? (enCurso ? '● Misión en curso' : '▶ Continuar misión')
                  : estado.evidencias.length ? '▶ Continuar misión'
                  : '▶ Iniciar misión';
              btnIniciar.disabled = estado.fase === 'completada' || (estado.fase === 'activa' && enCurso);
          }
          if (dossierEl) {
              const completa = estado.fase === 'completada';
              dossierEl.hidden = !completa;
              if (completa && dossierResumen) {
                  dossierResumen.textContent = 'Rango: ' + M.rango(estado.bateria, estado.reintentos)
                      + ' · Batería restante: ' + bateria + ' %'
                      + (estado.reintentos ? ' · Reintentos: ' + estado.reintentos : '')
                      + ' · Evidencias: ' + estado.evidencias.length + '/' + M.ARCHIVOS.length
                      + '. «' + M.FRASE_CIERRE + '»';
              }
          }
          pintarExpediente();
          pintarChips();
      }

      function aplicarResultado(resultado) {
          estado = resultado.estado;
          if (resultado.tipo === 'limpiar') tOut.innerHTML = '';
          else imprimir(resultado.lineas,
              resultado.tipo === 'apagon' ? 'terminal-apagon'
              : resultado.tipo === 'desconocido' || resultado.tipo === 'error' ? 'terminal-alerta'
              : resultado.tipo === 'completada' ? 'terminal-success' : '');
          if (resultado.evidenciaNueva) addWatts(5); // recompensa en el HUD
          if (estado.fase === 'completada' || estado.fase === 'apagada') enCurso = false;
          guardar();
          pintar();
      }

      function ejecutar(entrada) {
          const texto = String(entrada || '').trim();
          if (!texto) return;
          imprimir(['root@cuba-solar:~# ' + texto], 'terminal-comando');
          const resultado = M.aplicarComando(estado, texto, DATOS);
          if (resultado.tipo === 'inicio' || resultado.tipo === 'reintento') enCurso = true;
          if (resultado.tipo === 'reinicio') enCurso = false;
          aplicarResultado(resultado);
      }

      if (tCont) tCont.addEventListener('click', (evento) => {
          if (evento.target === tCont || evento.target === tOut) tIn.focus();
      });
      tIn.addEventListener('keydown', (evento) => {
          if (evento.key === 'Enter' || evento.keyCode === 13) {
              evento.preventDefault();
              const comando = tIn.value;
              tIn.value = '';
              ejecutar(comando);
          }
      });
      if (btnIniciar) btnIniciar.addEventListener('click', () => ejecutar('iniciar'));
      if (btnReiniciar) btnReiniciar.addEventListener('click', () => ejecutar('reiniciar'));

      // Drenaje: 1 punto cada SEGUNDOS_POR_PUNTO en experiencia completa;
      // en modo tranquilo/reducido no hay cuenta atrás. Pausa con la
      // pestaña oculta para no castigar salir de la página.
      const temporizadorMision = setInterval(() => {
          if (!enCurso || estado.fase !== 'activa' || document.hidden || tranquilo()) return;
          segundosAcumulados += 1;
          if (segundosAcumulados < M.SEGUNDOS_POR_PUNTO) return;
          segundosAcumulados = 0;
          const resultado = M.drenar(estado, M.SEGUNDOS_POR_PUNTO, false);
          if (resultado.tipo === 'apagon') aplicarResultado(resultado);
          else { estado = resultado.estado; guardar(); pintar(); }
      }, 1000);
      if (temporizadorMision && typeof temporizadorMision.unref === 'function') temporizadorMision.unref();
      experiencia.alCambiar(() => pintar());

      // --- Dossier: PNG en cliente sin librerías, copiar y compartir ---
      function dibujarDossier() {
          const lienzo = document.createElement('canvas');
          lienzo.width = 1200; lienzo.height = 1500;
          const ctx = lienzo.getContext && lienzo.getContext('2d');
          if (!ctx) return null;
          const envolver = (texto, x, y, anchoMax, altoLinea) => {
              const palabras = texto.split(' ');
              let linea = '';
              palabras.forEach((palabra) => {
                  const prueba = linea ? linea + ' ' + palabra : palabra;
                  if (ctx.measureText(prueba).width > anchoMax && linea) {
                      ctx.fillText(linea, x, y); y += altoLinea; linea = palabra;
                  } else linea = prueba;
              });
              if (linea) { ctx.fillText(linea, x, y); y += altoLinea; }
              return y;
          };
          ctx.fillStyle = '#020602'; ctx.fillRect(0, 0, 1200, 1500);
          ctx.strokeStyle = '#00ff00'; ctx.lineWidth = 4; ctx.strokeRect(36, 36, 1128, 1428);
          ctx.fillStyle = '#00ff00';
          ctx.font = 'bold 44px "Space Mono", monospace';
          ctx.fillText('DOSSIER DE OPERADORA', 80, 130);
          ctx.font = '30px "Space Mono", monospace';
          ctx.fillStyle = '#a7f3a7';
          ctx.fillText('Termodinámica del Silencio · Misión de rescate de datos', 80, 185);
          ctx.fillStyle = '#00e5ff';
          ctx.font = 'bold 40px "Space Mono", monospace';
          ctx.fillText('★ ' + M.rango(estado.bateria, estado.reintentos), 80, 270);
          ctx.fillStyle = '#e5e7eb';
          ctx.font = '30px "Space Mono", monospace';
          ctx.fillText('Batería restante: ' + Math.round(estado.bateria) + ' %'
              + (estado.reintentos ? ' · Reintentos: ' + estado.reintentos : '')
              + ' · Evidencias: ' + estado.evidencias.length + '/' + M.ARCHIVOS.length, 80, 325);
          let y = 420;
          M.ARCHIVOS.forEach((archivo) => {
              if (!estado.evidencias.includes(archivo.id)) return;
              const evidencia = archivo.construir(DATOS);
              ctx.fillStyle = '#00ff00';
              ctx.font = 'bold 32px "Space Mono", monospace';
              y = envolver('✓ ' + archivo.titulo, 80, y, 1040, 42);
              ctx.fillStyle = '#e5e7eb';
              ctx.font = '28px "Space Mono", monospace';
              y = envolver(evidencia.resumen, 80, y, 1040, 38);
              ctx.fillStyle = '#9ca3af';
              ctx.font = '24px "Space Mono", monospace';
              y = envolver(evidencia.limite, 80, y, 1040, 34);
              y += 34;
          });
          ctx.fillStyle = '#a7f3a7';
          ctx.font = 'italic 30px Georgia, serif';
          y = envolver('«' + M.FRASE_CIERRE + '»', 80, Math.max(y, 1300), 1040, 42);
          ctx.fillStyle = '#9ca3af';
          ctx.font = '26px "Space Mono", monospace';
          ctx.fillText('Investigación y data storytelling por Jenedy Juárez', 80, 1420);
          return lienzo;
      }

      function avisar(texto) { if (dossierAviso) dossierAviso.textContent = texto; }

      const btnDescargar = el('mision-descargar');
      if (btnDescargar) btnDescargar.addEventListener('click', () => {
          const lienzo = dibujarDossier();
          if (!lienzo) { avisar('Tu navegador no pudo generar la imagen; usa «Copiar texto».'); return; }
          const descargar = (url) => {
              const enlace = document.createElement('a');
              enlace.href = url;
              enlace.download = 'dossier-operadora.png';
              document.body.appendChild(enlace);
              enlace.click();
              enlace.remove();
              avisar('Dossier descargado como PNG.');
          };
          if (lienzo.toBlob) {
              lienzo.toBlob((blob) => {
                  if (blob && window.URL && URL.createObjectURL) descargar(URL.createObjectURL(blob));
                  else if (lienzo.toDataURL) descargar(lienzo.toDataURL('image/png'));
                  else avisar('No se pudo generar la imagen; usa «Copiar texto».');
              }, 'image/png');
          } else if (lienzo.toDataURL) descargar(lienzo.toDataURL('image/png'));
          else avisar('No se pudo generar la imagen; usa «Copiar texto».');
      });

      const copiarTexto = async () => {
          const texto = M.textoDossier(estado, DATOS);
          try {
              if (navigator.clipboard && navigator.clipboard.writeText) {
                  await navigator.clipboard.writeText(texto);
                  avisar('Dossier copiado como texto.');
                  return true;
              }
              throw new Error('sin portapapeles');
          } catch (e) {
              const area = document.createElement('textarea');
              area.value = texto;
              document.body.appendChild(area);
              area.select();
              let ok = false;
              try { ok = document.execCommand('copy'); } catch (err) {}
              area.remove();
              avisar(ok ? 'Dossier copiado como texto.' : 'No se pudo copiar automáticamente; escribe dossier en la terminal para verlo.');
              return ok;
          }
      };
      const btnCopiar = el('mision-copiar');
      if (btnCopiar) btnCopiar.addEventListener('click', copiarTexto);

      const btnCompartir = el('mision-compartir');
      if (btnCompartir) btnCompartir.addEventListener('click', async () => {
          const texto = M.textoDossier(estado, DATOS);
          try {
              const lienzo = dibujarDossier();
              if (lienzo && lienzo.toBlob && navigator.canShare && navigator.share) {
                  const blob = await new Promise((resolve) => lienzo.toBlob(resolve, 'image/png'));
                  if (blob) {
                      const archivo = new File([blob], 'dossier-operadora.png', { type: 'image/png' });
                      if (navigator.canShare({ files: [archivo] })) {
                          await navigator.share({ title: 'Dossier de operadora', text: texto, files: [archivo] });
                          avisar('Dossier compartido.');
                          return;
                      }
                  }
              }
              if (navigator.share) {
                  await navigator.share({ title: 'Dossier de operadora', text: texto });
                  avisar('Dossier compartido.');
                  return;
              }
              throw new Error('sin Web Share');
          } catch (e) {
              if (e && e.name === 'AbortError') return; // la persona canceló
              avisar('Compartir no está disponible aquí; te copio el dossier como texto.');
              copiarTexto();
          }
      });

      // Arranque: briefing o reanudación sin repetir lo ya recuperado.
      tOut.innerHTML = '';
      if (estado.fase === 'completada') {
          imprimir(['SISTEMA v3.0 · MISIÓN DE RESCATE DE DATOS',
              '★ Ya completaste la misión. Tu dossier sigue disponible debajo.',
              ...M.lineasEstado(estado)], 'terminal-success');
      } else if (estado.evidencias.length || estado.fase !== 'sin-iniciar') {
          imprimir(['SISTEMA v3.0 · MISIÓN DE RESCATE DE DATOS',
              'Progreso recuperado: no tendrás que repetir lo ya rescatado.',
              ...M.lineasEstado(estado),
              'Pulsa «Continuar misión» o escribe iniciar.'], '');
      } else {
          imprimir(['SISTEMA v3.0 · MISIÓN DE RESCATE DE DATOS',
              'Operadora, la red se cae y 5 archivos de evidencia quedan dentro.',
              'Pulsa «Iniciar misión», toca los botones de comandos o escribe help.'], '');
      }
      guardar();
      pintar();
    });


    // SELECTOR DE MODO DE LA TERMINAL (misión / despacho). Independiente
    // de ambos modos: cambiar de pestaña solo muestra/oculta paneles y
    // no pierde el progreso de ninguno.
    seguro('modos-terminal', () => {
      const tabMision = document.getElementById('tab-mision');
      const tabDespacho = document.getElementById('tab-despacho');
      const panelMision = document.getElementById('panel-mision');
      const panelDespacho = document.getElementById('panel-despacho');
      if (!tabMision || !tabDespacho || !panelMision || !panelDespacho) return;
      const pestanas = [
          { tab: tabMision, panel: panelMision },
          { tab: tabDespacho, panel: panelDespacho }
      ];
      function activar(indice, enfocar) {
          pestanas.forEach((entrada, i) => {
              const activa = i === indice;
              entrada.tab.setAttribute('aria-selected', activa ? 'true' : 'false');
              entrada.tab.tabIndex = activa ? 0 : -1;
              entrada.panel.hidden = !activa;
          });
          if (enfocar) pestanas[indice].tab.focus();
      }
      pestanas.forEach((entrada, i) => {
          entrada.tab.addEventListener('click', () => activar(i, false));
          entrada.tab.addEventListener('keydown', (evento) => {
              if (evento.key === 'ArrowRight' || evento.key === 'ArrowLeft') {
                  evento.preventDefault();
                  activar((i + 1) % pestanas.length, true);
              }
          });
      });
      activar(0, false);
    });

    // TURNO DE DESPACHO (lógica pura en despacho-terminal.js).
    // Simulación ilustrativa etiquetada: poner a quien se queja de la
    // distribución en la silla de quien reparte. Sin puntuación ni nota
    // moral; al amanecer, parte descriptivo descargable/compartible.
    seguro('despacho', () => {
      const D = (typeof DespachoTerminal !== 'undefined') ? DespachoTerminal : null;
      const el = (id) => document.getElementById(id);
      const estadoEl = el('despacho-estado');
      const eventoEl = el('despacho-evento');
      const sectoresEl = el('despacho-sectores');
      if (!sectoresEl || !estadoEl) return;
      if (!D) {
          estadoEl.textContent = 'El turno de despacho no pudo cargar. Recarga la página.';
          return;
      }
      const presupuestoValor = el('despacho-presupuesto-valor');
      const presupuestoBarra = el('despacho-presupuesto-barra');
      const presupuestoRelleno = el('despacho-presupuesto-relleno');
      const btnIniciar = el('despacho-iniciar');
      const btnReiniciar = el('despacho-reiniciar');
      const btnConfirmar = el('despacho-confirmar');
      const avisoEl = el('despacho-aviso');
      const consecuenciasEl = el('despacho-consecuencias');
      const acumuladoEl = el('despacho-acumulado');
      const parteEl = el('despacho-parte');
      const parteResumen = el('despacho-parte-resumen');
      const parteAviso = el('despacho-parte-aviso');

      const memoria = {};
      const almacen = {
          getItem: (clave) => {
              try { return window.localStorage.getItem(clave); }
              catch (e) { return Object.prototype.hasOwnProperty.call(memoria, clave) ? memoria[clave] : null; }
          },
          setItem: (clave, valor) => {
              memoria[clave] = valor;
              try { window.localStorage.setItem(clave, valor); } catch (e) {}
          }
      };
      let estado = D.deserializar(almacen.getItem(D.CLAVE_ALMACEN));
      let ultimasConsecuencias = null;
      const guardar = () => almacen.setItem(D.CLAVE_ALMACEN, D.serializar(estado));
      const avisar = (texto) => { if (avisoEl) avisoEl.textContent = texto || ''; };
      const avisarParte = (texto) => { if (parteAviso) parteAviso.textContent = texto || ''; };

      // Controles por sector, creados una vez y actualizados al pintar.
      const controles = {};
      D.SECTORES.forEach((sector) => {
          const caja = document.createElement('div');
          caja.className = 'despacho-sector';
          const cabecera = document.createElement('div');
          cabecera.className = 'despacho-sector-cabecera';
          const nombre = document.createElement('span');
          nombre.className = 'despacho-sector-nombre';
          nombre.textContent = sector.icono + ' ' + sector.nombre;
          const chip = document.createElement('span');
          chip.className = 'despacho-estado-chip';
          const cifras = document.createElement('span');
          cifras.className = 'despacho-sector-cifras';
          cabecera.appendChild(nombre);
          cabecera.appendChild(chip);
          cabecera.appendChild(cifras);
          const fila = document.createElement('div');
          fila.className = 'despacho-sector-controles';
          const menos = document.createElement('button');
          menos.type = 'button';
          menos.className = 'despacho-paso';
          menos.textContent = '−';
          menos.setAttribute('aria-label', 'Quitar energía a ' + sector.nombre);
          const slider = document.createElement('input');
          slider.type = 'range';
          slider.className = 'despacho-slider';
          slider.min = '0';
          slider.step = '1';
          slider.setAttribute('aria-label', 'Energía para ' + sector.nombre + ' (' + D.UNIDAD + ')');
          const mas = document.createElement('button');
          mas.type = 'button';
          mas.className = 'despacho-paso';
          mas.textContent = '+';
          mas.setAttribute('aria-label', 'Dar energía a ' + sector.nombre);
          fila.appendChild(menos);
          fila.appendChild(slider);
          fila.appendChild(mas);
          const coberturaBarra = document.createElement('div');
          coberturaBarra.className = 'despacho-cobertura';
          const coberturaRelleno = document.createElement('div');
          coberturaRelleno.className = 'despacho-cobertura-relleno';
          coberturaBarra.appendChild(coberturaRelleno);
          caja.appendChild(cabecera);
          caja.appendChild(fila);
          caja.appendChild(coberturaBarra);
          sectoresEl.appendChild(caja);
          controles[sector.id] = { chip, cifras, menos, mas, slider, coberturaRelleno };

          const aplicar = (resultado) => {
              estado = resultado.estado;
              if (!resultado.ok && resultado.motivo === 'presupuesto') {
                  avisar('No hay más energía que repartir: para dar a un sector, quita primero a otro. Eso es el dilema.');
              } else if (resultado.ok) avisar('');
              guardar();
              pintar();
          };
          menos.addEventListener('click', () => aplicar(D.ajustar(estado, sector.id, -2)));
          mas.addEventListener('click', () => aplicar(D.ajustar(estado, sector.id, 2)));
          slider.addEventListener('input', () => aplicar(D.fijar(estado, sector.id, Number(slider.value))));
      });

      function pintar() {
          const enCurso = estado.fase === 'en-curso';
          const ronda = D.RONDAS[Math.min(estado.ronda, D.RONDAS.length - 1)];
          const pres = D.presupuesto(estado);
          if (estado.fase === 'sin-iniciar') {
              estadoEl.textContent = 'Turno sin iniciar · 18:00–06:00 · 4 tramos'
                  + (estado.turnosCompletados ? ' · Turnos completados: ' + estado.turnosCompletados : '');
              if (eventoEl) eventoEl.textContent = 'Pulsa «Iniciar turno» para sentarte en la silla de despacho. '
                  + D.ETIQUETA_ILUSTRATIVA;
          } else if (estado.fase === 'amanecer') {
              estadoEl.textContent = '🌅 Amanecer · Turno completado'
                  + ' · Turnos completados: ' + estado.turnosCompletados;
              if (eventoEl) eventoEl.textContent = 'La noche terminó. Tu parte de turno está debajo. '
                  + D.ETIQUETA_ILUSTRATIVA;
          } else {
              estadoEl.textContent = 'Tramo ' + (estado.ronda + 1) + '/' + D.RONDAS.length
                  + ' · ' + ronda.tramo + ' · ' + ronda.titulo;
              if (eventoEl) eventoEl.textContent = ronda.evento + ' ' + D.ETIQUETA_ILUSTRATIVA;
          }
          if (presupuestoValor) {
              presupuestoValor.textContent = enCurso || estado.fase === 'amanecer'
                  ? pres.asignado + '/' + pres.disponible + ' repartidas · faltan ' + pres.deficit
                      + ' para cubrir la demanda (' + pres.demandaTotal + ')'
                  : '—';
          }
          const pctRepartido = pres.disponible > 0 ? Math.round(100 * pres.asignado / pres.disponible) : 0;
          if (presupuestoRelleno) presupuestoRelleno.style.width = (enCurso ? pctRepartido : 0) + '%';
          if (presupuestoBarra) presupuestoBarra.setAttribute('aria-valuenow', String(enCurso ? pctRepartido : 0));
          if (btnIniciar) {
              btnIniciar.textContent = estado.fase === 'amanecer' ? '↺ Hacer otro turno'
                  : enCurso ? '● Turno en curso'
                  : estado.historial.length ? '▶ Continuar turno' : '▶ Iniciar turno';
              btnIniciar.disabled = enCurso;
          }
          if (btnConfirmar) {
              btnConfirmar.disabled = !enCurso || pres.libre > 0;
              btnConfirmar.textContent = enCurso && pres.libre > 0
                  ? '✔ Confirmar reparto (quedan ' + pres.libre + ' sin repartir)'
                  : '✔ Confirmar reparto';
          }
          D.SECTORES.forEach((sector) => {
              const c = controles[sector.id];
              const demanda = ronda.demandas[sector.id];
              const asignado = estado.asignaciones[sector.id] || 0;
              const pct = enCurso || estado.fase === 'amanecer' ? D.cobertura(estado, sector.id) : 0;
              const nombreEstado = D.estadoSector(pct);
              const claseEstado = nombreEstado === 'a oscuras' ? 'oscuras' : nombreEstado;
              c.chip.textContent = enCurso || estado.fase === 'amanecer' ? nombreEstado : 'en espera';
              c.chip.className = 'despacho-estado-chip ' + claseEstado;
              c.cifras.textContent = (enCurso || estado.fase === 'amanecer')
                  ? asignado + '/' + demanda + ' · ' + pct + ' % de su demanda'
                  : 'demanda ' + demanda;
              c.slider.max = String(demanda);
              c.slider.value = String(asignado);
              c.slider.disabled = !enCurso;
              c.slider.setAttribute('aria-valuetext', asignado + ' de ' + demanda + ' (' + pct + ' %)');
              c.menos.disabled = !enCurso || asignado <= 0;
              c.mas.disabled = !enCurso || asignado >= demanda || pres.libre <= 0;
              c.coberturaRelleno.style.width = pct + '%';
              c.coberturaRelleno.className = 'despacho-cobertura-relleno ' + claseEstado;
          });
          if (consecuenciasEl) {
              consecuenciasEl.innerHTML = '';
              if (ultimasConsecuencias) {
                  ultimasConsecuencias.forEach((c) => {
                      const p = document.createElement('p');
                      p.textContent = c.nombre + ' (' + c.cobertura + ' %, ' + c.estado + '): ' + c.texto;
                      consecuenciasEl.appendChild(p);
                  });
              } else {
                  const p = document.createElement('p');
                  p.className = 'despacho-vacio';
                  p.textContent = estado.historial.length
                      ? 'Turno recuperado: tu reparto anterior se conserva.'
                      : 'Aún no has confirmado ningún reparto.';
                  consecuenciasEl.appendChild(p);
              }
          }
          if (acumuladoEl) {
              acumuladoEl.innerHTML = '';
              if (estado.historial.length) {
                  const acum = D.acumulado(estado.historial);
                  D.SECTORES.forEach((sector) => {
                      const li = document.createElement('li');
                      const datos = acum.porSector[sector.id];
                      li.className = 'recuperada';
                      li.textContent = sector.icono + ' ' + sector.nombre + ': cobertura media '
                          + datos.coberturaMedia + ' % · '
                          + String(datos.horasApagon).replace('.', ',')
                          + ' h de apagón repartidas';
                      acumuladoEl.appendChild(li);
                  });
                  const li = document.createElement('li');
                  li.textContent = D.descripcionReparto(estado.historial);
                  acumuladoEl.appendChild(li);
              }
          }
          if (parteEl) {
              const amanecer = estado.fase === 'amanecer';
              parteEl.hidden = !amanecer;
              if (amanecer && parteResumen) {
                  parteResumen.textContent = D.descripcionReparto(estado.historial)
                      + ' ' + D.REFLEXION_CIERRE + ' ' + D.ETIQUETA_ILUSTRATIVA;
              }
          }
      }

      function empezar() {
          estado = D.iniciar(estado);
          ultimasConsecuencias = null;
          avisar('');
          guardar();
          pintar();
      }
      if (btnIniciar) btnIniciar.addEventListener('click', empezar);
      if (btnReiniciar) btnReiniciar.addEventListener('click', () => {
          estado = D.reiniciar(estado);
          ultimasConsecuencias = null;
          avisar('');
          guardar();
          pintar();
      });
      const btnOtro = el('despacho-otro');
      if (btnOtro) btnOtro.addEventListener('click', empezar);
      if (btnConfirmar) btnConfirmar.addEventListener('click', () => {
          const resultado = D.confirmar(estado);
          if (!resultado.ok) {
              avisar(resultado.lineas.join(' '));
              return;
          }
          estado = resultado.estado;
          ultimasConsecuencias = resultado.consecuencias;
          avisar(resultado.amanecer
              ? '🌅 Amaneció. Este es tu parte de turno.'
              : 'Reparto confirmado. ' + (resultado.evento || ''));
          if (resultado.amanecer) addWatts(5); // recompensa en el HUD
          guardar();
          pintar();
      });

      // --- Parte de turno: PNG sin librerías, copiar y compartir ---
      function dibujarParte() {
          const lienzo = document.createElement('canvas');
          lienzo.width = 1200; lienzo.height = 1500;
          const ctx = lienzo.getContext && lienzo.getContext('2d');
          if (!ctx) return null;
          const envolver = (texto, x, y, anchoMax, altoLinea) => {
              const palabras = texto.split(' ');
              let linea = '';
              palabras.forEach((palabra) => {
                  const prueba = linea ? linea + ' ' + palabra : palabra;
                  if (ctx.measureText(prueba).width > anchoMax && linea) {
                      ctx.fillText(linea, x, y); y += altoLinea; linea = palabra;
                  } else linea = prueba;
              });
              if (linea) { ctx.fillText(linea, x, y); y += altoLinea; }
              return y;
          };
          const acum = D.acumulado(estado.historial);
          ctx.fillStyle = '#020602'; ctx.fillRect(0, 0, 1200, 1500);
          ctx.strokeStyle = '#00ff00'; ctx.lineWidth = 4; ctx.strokeRect(36, 36, 1128, 1428);
          ctx.fillStyle = '#00ff00';
          ctx.font = 'bold 44px "Space Mono", monospace';
          ctx.fillText('PARTE DE TURNO', 80, 130);
          ctx.font = '30px "Space Mono", monospace';
          ctx.fillStyle = '#a7f3a7';
          ctx.fillText('Despacho nocturno 18:00–06:00 · Termodinámica del Silencio', 80, 185);
          ctx.fillStyle = '#fde68a';
          ctx.font = '26px "Space Mono", monospace';
          let y = envolver('⚠ ' + D.ETIQUETA_ILUSTRATIVA, 80, 240, 1040, 36);
          ctx.fillStyle = '#00e5ff';
          ctx.font = 'bold 32px "Space Mono", monospace';
          y = envolver(D.descripcionReparto(estado.historial), 80, y + 30, 1040, 44);
          y += 30;
          D.SECTORES.forEach((sector) => {
              const datos = acum.porSector[sector.id];
              ctx.fillStyle = '#00ff00';
              ctx.font = 'bold 32px "Space Mono", monospace';
              y = envolver(sector.nombre, 80, y, 1040, 42);
              ctx.fillStyle = '#e5e7eb';
              ctx.font = '28px "Space Mono", monospace';
              y = envolver('Cobertura media ' + datos.coberturaMedia + ' % · '
                  + String(datos.horasApagon).replace('.', ',')
                  + ' h de apagón repartidas en la noche', 80, y, 1040, 38);
              y += 26;
          });
          ctx.fillStyle = '#a7f3a7';
          ctx.font = 'italic 30px Georgia, serif';
          y = envolver(D.REFLEXION_CIERRE, 80, Math.max(y, 1180), 1040, 42);
          ctx.fillStyle = '#9ca3af';
          ctx.font = '26px "Space Mono", monospace';
          ctx.fillText('Investigación y data storytelling por Jenedy Juárez', 80, 1420);
          return lienzo;
      }

      const btnDescargar = el('despacho-descargar');
      if (btnDescargar) btnDescargar.addEventListener('click', () => {
          const lienzo = dibujarParte();
          if (!lienzo) { avisarParte('Tu navegador no pudo generar la imagen; usa «Copiar texto».'); return; }
          const descargar = (url) => {
              const enlace = document.createElement('a');
              enlace.href = url;
              enlace.download = 'parte-de-turno-despacho.png';
              document.body.appendChild(enlace);
              enlace.click();
              enlace.remove();
              avisarParte('Parte de turno descargado como PNG.');
          };
          if (lienzo.toBlob) {
              lienzo.toBlob((blob) => {
                  if (blob && window.URL && URL.createObjectURL) descargar(URL.createObjectURL(blob));
                  else if (lienzo.toDataURL) descargar(lienzo.toDataURL('image/png'));
                  else avisarParte('No se pudo generar la imagen; usa «Copiar texto».');
              }, 'image/png');
          } else if (lienzo.toDataURL) descargar(lienzo.toDataURL('image/png'));
          else avisarParte('No se pudo generar la imagen; usa «Copiar texto».');
      });

      const copiarParte = async () => {
          const texto = D.textoParte(estado);
          try {
              if (navigator.clipboard && navigator.clipboard.writeText) {
                  await navigator.clipboard.writeText(texto);
                  avisarParte('Parte de turno copiado como texto.');
                  return true;
              }
              throw new Error('sin portapapeles');
          } catch (e) {
              const area = document.createElement('textarea');
              area.value = texto;
              document.body.appendChild(area);
              area.select();
              let ok = false;
              try { ok = document.execCommand('copy'); } catch (err) {}
              area.remove();
              avisarParte(ok ? 'Parte de turno copiado como texto.' : 'No se pudo copiar automáticamente.');
              return ok;
          }
      };
      const btnCopiar = el('despacho-copiar');
      if (btnCopiar) btnCopiar.addEventListener('click', copiarParte);

      const btnCompartir = el('despacho-compartir');
      if (btnCompartir) btnCompartir.addEventListener('click', async () => {
          const texto = D.textoParte(estado);
          try {
              const lienzo = dibujarParte();
              if (lienzo && lienzo.toBlob && navigator.canShare && navigator.share) {
                  const blob = await new Promise((resolve) => lienzo.toBlob(resolve, 'image/png'));
                  if (blob) {
                      const archivo = new File([blob], 'parte-de-turno-despacho.png', { type: 'image/png' });
                      if (navigator.canShare({ files: [archivo] })) {
                          await navigator.share({ title: 'Parte de turno · Despacho nocturno', text: texto, files: [archivo] });
                          avisarParte('Parte de turno compartido.');
                          return;
                      }
                  }
              }
              if (navigator.share) {
                  await navigator.share({ title: 'Parte de turno · Despacho nocturno', text: texto });
                  avisarParte('Parte de turno compartido.');
                  return;
              }
              throw new Error('sin Web Share');
          } catch (e) {
              if (e && e.name === 'AbortError') return;
              avisarParte('Compartir no está disponible aquí; te copio el parte como texto.');
              copiarParte();
          }
      });

      guardar();
      pintar();
    });

// RUTA GUIADA: caminos de entrada, mapa de capas con progreso,
    // puentes entre secciones y cierre del recorrido. La lógica pura
    // vive en ruta-guiada.js; aquí solo se cablea el DOM.
    seguro('ruta-guiada', () => {
        if (typeof RutaGuiada === 'undefined') return;
        const memoria = {};
        const leer = () => {
            try { return window.localStorage.getItem(RutaGuiada.CLAVE_ALMACEN); }
            catch (e) { return memoria[RutaGuiada.CLAVE_ALMACEN] || null; }
        };
        const guardar = () => {
            const texto = RutaGuiada.serializar(estado);
            memoria[RutaGuiada.CLAVE_ALMACEN] = texto;
            try { window.localStorage.setItem(RutaGuiada.CLAVE_ALMACEN, texto); } catch (e) { /* queda en memoria */ }
        };
        let estado = RutaGuiada.deserializar(leer());

        const crear = (etiqueta, clase, texto) => {
            const el = document.createElement(etiqueta);
            if (clase) el.className = clase;
            if (texto !== undefined) el.textContent = texto;
            return el;
        };

        // Mapa de ruta: una fila por capa, en orden.
        const lista = document.getElementById('ruta-lista');
        const filas = {};
        if (lista) {
            RutaGuiada.CAPAS.forEach((capa, i) => {
                const li = crear('li');
                const enlace = crear('a');
                enlace.setAttribute('href', '#' + capa.id);
                enlace.setAttribute('aria-label', `${capa.capa}: ${capa.nombre}. ${capa.descubre} Tiempo estimado: ${capa.tiempo}.`);
                const marca = crear('span', 'ruta-estado', String(i + 1));
                marca.setAttribute('aria-hidden', 'true');
                const texto = crear('span', 'ruta-capa-texto');
                texto.appendChild(crear('strong', '', capa.nombre));
                texto.appendChild(crear('span', '', capa.descubre));
                const meta = crear('span', 'ruta-capa-meta', `${capa.capa}\n${capa.tiempo}`);
                enlace.appendChild(marca);
                enlace.appendChild(texto);
                enlace.appendChild(meta);
                li.appendChild(enlace);
                lista.appendChild(li);
                filas[capa.id] = { li, marca, numero: i + 1 };
            });
        }

        // Puentes al final de cada capa (salvo la última): frase que
        // conecta con la siguiente + saltos discretos a lo útil/juego.
        RutaGuiada.CAPAS.forEach((capa, i) => {
            if (!capa.puente) return;
            const siguienteCapa = RutaGuiada.CAPAS[i + 1];
            const seccion = document.getElementById(capa.id);
            if (!seccion) return;
            const tarjeta = (typeof seccion.querySelector === 'function'
                && seccion.querySelector('.data-card')) || seccion;
            if (typeof tarjeta.querySelector === 'function' && tarjeta.querySelector('.ruta-puente')) return;
            const puente = crear('nav', 'ruta-puente');
            puente.setAttribute('aria-label', `Siguiente capa tras ${capa.nombre}`);
            puente.appendChild(crear('p', '', capa.puente));
            const acciones = crear('div', 'ruta-puente-acciones');
            const enlace = crear('a', 'ruta-puente-siguiente', `Siguiente: ${siguienteCapa.nombre} →`);
            enlace.setAttribute('href', '#' + siguienteCapa.id);
            acciones.appendChild(enlace);
            [['calculadora-section', 'Saltar a la calculadora'], ['terminal', 'Saltar a la terminal']]
                .forEach(([destino, etiqueta]) => {
                    if (capa.id === destino || siguienteCapa.id === destino) return;
                    const salto = crear('a', 'ruta-puente-salto', etiqueta);
                    salto.setAttribute('href', '#' + destino);
                    acciones.appendChild(salto);
                });
            puente.appendChild(acciones);
            tarjeta.appendChild(puente);
        });

        const pintar = () => {
            const p = RutaGuiada.progreso(estado);
            const texto = document.getElementById('ruta-progreso');
            if (texto) texto.textContent = RutaGuiada.textoProgreso(estado)
                + (p.completa ? ' · recorrido completo 🌞' : '');
            const barra = document.getElementById('ruta-barra');
            if (barra) barra.setAttribute('aria-valuenow', String(p.visitadas));
            const relleno = document.getElementById('ruta-barra-relleno');
            if (relleno) relleno.style.width = p.porcentaje + '%';
            const mini = document.getElementById('ruta-mini');
            if (mini) {
                mini.textContent = `${p.visitadas}/${p.total}`;
                mini.setAttribute('aria-label', `Progreso del recorrido: ${RutaGuiada.textoProgreso(estado)}`);
            }
            RutaGuiada.CAPAS.forEach((capa) => {
                const fila = filas[capa.id];
                if (!fila) return;
                const visitada = estado.visitadas.includes(capa.id);
                if (fila.li.classList) fila.li.classList.toggle('visitada', visitada);
                fila.marca.textContent = visitada ? '✓' : String(fila.numero);
            });
            const continuar = document.getElementById('ruta-continuar');
            const proxima = RutaGuiada.siguiente(estado);
            if (continuar) {
                const mostrar = p.empezada && !p.completa && !!proxima;
                continuar.hidden = !mostrar;
                if (mostrar) {
                    const enlace = document.getElementById('ruta-continuar-enlace');
                    if (enlace) {
                        enlace.setAttribute('href', '#' + proxima.id);
                        enlace.textContent = `▶ Continuar donde ibas: ${proxima.nombre}`;
                    }
                    const detalle = document.getElementById('ruta-continuar-progreso');
                    if (detalle) detalle.textContent = `Llevas ${RutaGuiada.textoProgreso(estado)}`;
                }
            }
            const cierre = document.getElementById('ruta-cierre');
            if (cierre) cierre.hidden = !p.completa;
        };

        const marcar = (id) => {
            if (!RutaGuiada.capaPorId(id) || estado.visitadas.includes(id)) return;
            estado = RutaGuiada.marcarVisitada(estado, id);
            guardar();
            pintar();
        };

        // Capa visitada al entrar en pantalla; sin IntersectionObserver,
        // cuentan los clics de la ruta y el ancla inicial.
        if (typeof window.IntersectionObserver === 'function') {
            const observador = new window.IntersectionObserver((entradas) => {
                entradas.forEach((entrada) => {
                    if (entrada.isIntersecting && entrada.target && entrada.target.id) {
                        marcar(entrada.target.id);
                    }
                });
            }, { rootMargin: '-30% 0px -55% 0px', threshold: 0 });
            RutaGuiada.CAPAS.forEach((capa) => {
                const seccion = document.getElementById(capa.id);
                if (seccion) observador.observe(seccion);
            });
        }
        if (typeof document.querySelectorAll === 'function') {
            Array.prototype.forEach.call(
                document.querySelectorAll('.ruta-camino, .ruta-lista a, .ruta-puente a') || [],
                (enlace) => {
                    const destino = (enlace.getAttribute('href') || '').replace(/^#/, '');
                    enlace.addEventListener('click', () => marcar(destino));
                });
        }
        if (typeof window.location !== 'undefined' && window.location.hash) {
            marcar(window.location.hash.replace(/^#/, ''));
        }

        const compartir = document.getElementById('ruta-compartir');
        if (compartir) {
            compartir.addEventListener('click', async () => {
                const aviso = document.getElementById('ruta-cierre-aviso');
                const url = (typeof window.location !== 'undefined' && window.location.href) || '';
                const datos = {
                    title: 'La Resistencia de los Vatios · Termodinámica del Silencio',
                    text: 'Una historia con datos sobre la crisis eléctrica en Cuba y la autonomía solar.',
                    url
                };
                try {
                    if (typeof navigator !== 'undefined' && navigator.share) {
                        await navigator.share(datos);
                        if (aviso) aviso.textContent = 'Experiencia compartida. Gracias por pasar la luz 🌞';
                        return;
                    }
                    throw new Error('sin Web Share');
                } catch (e) {
                    if (e && e.name === 'AbortError') return;
                    try {
                        await navigator.clipboard.writeText(url);
                        if (aviso) aviso.textContent = 'Enlace copiado para compartir.';
                    } catch (e2) {
                        if (aviso) aviso.textContent = 'Comparte el enlace de esta página desde tu navegador.';
                    }
                }
            });
        }

        pintar();
    });

    // TYPEWRITER Y APAGÓN
    seguro('testimonios', () => {
        const tEl = document.getElementById('typewriter-text');
        if (!tEl || !hayDatos || !DATOS.testimonios.textos.length) return;
        const texts = DATOS.testimonios.textos;
        let tI = 0, cI = 0, del = false, temporizador = null;
        const pausar = () => { if (temporizador !== null) { clearTimeout(temporizador); temporizador = null; } };
        const mostrarCompleto = () => {
            pausar();
            tEl.textContent = texts[tI];
            cI = texts[tI].length; del = true;
        };
        const paso = () => {
            temporizador = null;
            if (experiencia.movimientoReducido()) { mostrarCompleto(); return; }
            if (document.hidden) return; // se reanuda al volver a la pestaña
            const cur = texts[tI];
            tEl.textContent = del ? cur.substring(0, cI - 1) : cur.substring(0, cI + 1);
            cI += del ? -1 : 1;
            let sp = del ? 30 : 50;
            if (!del && cI === cur.length) { sp = 2000; del = true; }
            else if (del && cI === 0) { del = false; tI = (tI + 1) % texts.length; sp = 500; }
            temporizador = setTimeout(paso, sp);
        };
        const actualizar = () => {
            if (experiencia.movimientoReducido()) mostrarCompleto();
            else if (!document.hidden && temporizador === null) temporizador = setTimeout(paso, 60);
        };
        typewriterApi = { actualizar, pausar };
        actualizar();
    });

    seguro('apagón', () => {
        const bBtn = document.getElementById('blackout-btn'), bOv = document.getElementById('blackout-overlay'), pSw = document.getElementById('power-switch');
        if (bBtn && bOv) bBtn.addEventListener('click', () => {
            sonabaAntesDelApagon = isPlaying;
            detenerAudio();
            bOv.classList.remove('hidden');
            // Apagón en vivo conectado con la calculadora (local).
            if (typeof SimuladorApagon !== 'undefined') {
                try { SimuladorApagon.iniciar(); } catch(e) {}
            }
            const tituloApagon = document.getElementById('apagon-titulo');
            if (tituloApagon && typeof tituloApagon.focus === 'function') tituloApagon.focus();
            else if (pSw && typeof pSw.focus === 'function') pSw.focus();
        });
        if (pSw && bOv) pSw.addEventListener('click', () => {
            if (typeof SimuladorApagon !== 'undefined') {
                try { SimuladorApagon.detener(); } catch(e) {}
            }
            bOv.classList.add('hidden');
            // Solo vuelve el sonido si sonaba antes y no hay modo tranquilo.
            if (sonabaAntesDelApagon) reanudarAudio();
            sonabaAntesDelApagon = false;
            if (bBtn && typeof bBtn.focus === 'function') bBtn.focus();
        });
    });
});
