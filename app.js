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
      // TERMINAL
      const tIn = document.getElementById('terminal-input'), tOut = document.getElementById('terminal-output');
      if(tOut) tOut.innerHTML = "SISTEMA v2.0\nEscribe 'help'.\n\n";
      if(tIn && tOut) {
          const tCont = document.querySelector('.terminal-container');
          if(tCont) tCont.addEventListener('click', () => tIn.focus());
          tIn.addEventListener('keydown', function(e) {
              if (e.key === 'Enter' || e.keyCode === 13) {
                  e.preventDefault(); const cmd = this.value.trim().toLowerCase(); this.value = '';
                  tOut.innerHTML += '<div style="margin-top: 5px;">root@cuba-solar:~# ' + cmd + '</div>';
                  const datosNasa = {}; if (hayDatos) DATOS.climaNasa.meses.forEach(m => { datosNasa[m.clave] = { irr: m.irradiancia, temp: m.temperatura }; });
                  if (!hayDatos && cmd !== 'clear' && cmd !== 'help' && cmd !== '') { tOut.innerHTML += '<div style="color: #ef4444;">[!] Datos locales no disponibles.</div><br>'; }
                  else if (cmd === 'clear') { tOut.innerHTML = ''; } 
                  else if (cmd === 'help') { tOut.innerHTML += '<div style="color: #00ff00; margin-bottom: 5px;">[ COMANDOS ]</div><div>- help: Lista.</div><div>- status: Sesgo.</div><div>- desclasificar: Datos.</div><div>- clima [mes]: NASA.</div><div>- onei: Paradoja.</div><div>- clear: Limpiar.</div><br>'; } 
                  else if (cmd === 'status') { tOut.innerHTML += '<div style="color: #fbbf24;">[!] Sesgo de no respuesta (' + DATOS.metodologia.negativaEstatalPct + '%).<br>[!] Pivotando a N=' + DATOS.metodologia.encuestadosN + ' y OSINT N=' + DATOS.metodologia.registrosOsint + '.</div><br>'; } 
                  else if (cmd === 'desclasificar') { tOut.innerHTML += '<div style="color: #f87171;">[!] ACCESO DENEGADO.<br>[OK] ' + DATOS.metodologia.encuestadosN + ' registros primarios cargados.</div><br>'; } 
                  else if (cmd === 'onei') { const rp = DATOS.paradojaOnei.resumenPorcentual; tOut.innerHTML += '<div style="color: #3b82f6;">[ PARADOJA ONEI ]</div><div>- Gen Total: ' + rp.generacionTotalPct + '%</div><div>- Potencia FV: +' + rp.potenciaFvPct + '%</div><div>- Gen FV Real: ' + rp.generacionFvPct + '%</div><br>'; } 
                  else if (cmd.startsWith('clima')) {
                      const partes = cmd.split(' ').filter(p => p.length > 0); let mesInput = partes[1];
                      const mesesValidos = { 'ene': 'ene', 'enero': 'ene', 'feb': 'feb', 'febrero': 'feb', 'mar': 'mar', 'marzo': 'mar', 'abr': 'abr', 'abril': 'abr', 'may': 'may', 'mayo': 'may', 'jun': 'jun', 'junio': 'jun', 'jul': 'jul', 'julio': 'jul', 'ago': 'ago', 'agosto': 'ago', 'sep': 'sep', 'septiembre': 'sep', 'oct': 'oct', 'octubre': 'oct', 'nov': 'nov', 'noviembre': 'nov', 'dic': 'dic', 'diciembre': 'dic' };
                      const mesClave = mesesValidos[mesInput];
                      if (mesClave && datosNasa[mesClave]) {
                          const d = datosNasa[mesClave]; let p = d.temp > 25 ? -((d.temp - 25) * 1.5).toFixed(0) : 0;
                          tOut.innerHTML += '<div style="color: #eab308;">[ NASA: ' + mesClave.toUpperCase() + ' ]</div><div>- Irradiancia: ' + d.irr + ' kWh/m²</div><div>- Temperatura: ' + d.temp + ' °C</div><div>- Pérdida: ' + p + '%</div><br>';
                      } else { tOut.innerHTML += '<div style="color: #ef4444;">[!] Mes no válido o no especificado.</div><br>'; }
                  } 
                  else if (cmd !== '') { tOut.innerHTML += '<div style="color: #ef4444;">No reconocido: ' + cmd + '</div><br>'; }
                  if (tCont) tCont.scrollTop = tCont.scrollHeight;
              }
          });
      }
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
