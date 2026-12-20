// Tests de la entrada sin fricción (experiencia.js + integración con
// app.js) con un DOM mínimo simulado, sin dependencias.
// Ejecutar desde la raíz del repo:  node --test tests/entrada.test.js
//
// La simulación carga los scripts locales en el orden de index.html
// (datos, calculadora, experiencia, app) SIN definir THREE, GSAP,
// Chart ni supabase: es el escenario "los CDN cayeron". La calculadora
// debe seguir dando resultados y la bienvenida/modo deben funcionar.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const raiz = path.join(__dirname, '..');
const DATOS = require('../data/datos.js');
const experienciaPura = require('../experiencia.js');
const apagonPuro = require('../simulador-apagon.js');

test('funciones puras: modo, bienvenida y movimiento efectivo', () => {
    assert.equal(experienciaPura.normalizarModo('tranquilo'), 'tranquilo');
    assert.equal(experienciaPura.normalizarModo('otra-cosa'), 'completa');
    assert.equal(experienciaPura.normalizarModo(null), 'completa');
    assert.equal(experienciaPura.debeMostrarBienvenida(null), true);
    assert.equal(experienciaPura.debeMostrarBienvenida('vista'), false);
    // El sistema manda: completa + prefers-reduced-motion = reducido.
    assert.equal(experienciaPura.movimientoReducidoEfectivo('completa', true), true);
    assert.equal(experienciaPura.movimientoReducidoEfectivo('tranquilo', false), true);
    assert.equal(experienciaPura.movimientoReducidoEfectivo('completa', false), false);
});

// --- DOM mínimo ---
function crearPagina({ almacen, prefiereReducido = false, conThree = false, chartExplota = false }) {
    const registro = new Map();
    class Elemento {
        constructor(etiqueta, id) {
            this.tagName = String(etiqueta || 'div').toUpperCase();
            this.id = id || '';
            this.children = [];
            this.parentElement = null;
            this.style = {};
            this.dataset = {};
            this.hidden = false;
            this.disabled = false;
            this.value = '';
            this.checked = false;
            this.textContent = '';
            this.className = '';
            this._innerHTML = '';
            this._atributos = new Map();
            this._oyentes = new Map();
            const clases = new Set();
            this.classList = {
                add: (...cs) => cs.forEach((c) => clases.add(c)),
                remove: (...cs) => cs.forEach((c) => clases.delete(c)),
                contains: (c) => clases.has(c),
                toggle: (c, fuerza) => {
                    const activa = fuerza === undefined ? !clases.has(c) : !!fuerza;
                    if (activa) clases.add(c); else clases.delete(c);
                    return activa;
                }
            };
            if (this.id) registro.set(this.id, this);
        }
        set innerHTML(valor) {
            this._innerHTML = String(valor);
            if (this._innerHTML === '') this.children = [];
            // Registra los <input> creados por innerHTML (filas de la calculadora).
            for (const coincidencia of this._innerHTML.matchAll(/<input[^>]*>/g)) {
                const html = coincidencia[0];
                const atributo = (nombre) => {
                    const m = html.match(new RegExp(nombre + '="([^"]*)"'));
                    return m ? m[1] : null;
                };
                const input = new Elemento('input', atributo('id') || '');
                input.checked = /\bchecked\b/.test(html);
                input.value = atributo('value') || '';
                for (const nombre of ['data-calc-sel', 'data-calc-w', 'data-calc-cant']) {
                    if (atributo(nombre)) input.setAttribute(nombre, atributo(nombre));
                }
            }
        }
        get innerHTML() { return this._innerHTML; }
        appendChild(hijo) {
            hijo.parentElement = this;
            this.children.push(hijo);
            if (hijo.id) registro.set(hijo.id, hijo);
            return hijo;
        }
        setAttribute(nombre, valor) { this._atributos.set(nombre, String(valor)); }
        getAttribute(nombre) { return this._atributos.has(nombre) ? this._atributos.get(nombre) : null; }
        removeAttribute(nombre) { this._atributos.delete(nombre); }
        addEventListener(tipo, fn) {
            if (!this._oyentes.has(tipo)) this._oyentes.set(tipo, []);
            this._oyentes.get(tipo).push(fn);
        }
        disparar(tipo, evento = {}) {
            (this._oyentes.get(tipo) || []).forEach((fn) => fn({ target: this, preventDefault() {}, ...evento }));
        }
        focus() { this.enfocado = true; }
        click() { this.disparar('click'); }
        dispatchEvent(evento) { this.disparar(evento.type, evento); return true; }
        querySelector(selector) {
            if (selector.startsWith('.')) {
                const clase = selector.slice(1);
                return this.children.find((h) => (h.className || '').split(' ').includes(clase)) || null;
            }
            return null;
        }
    }

    const oyentesDocumento = new Map();
    const enlacesIndice = ['#historia', '#datos', '#mapa', '#calculadora-section', '#terminal']
        .map((href) => { const a = new Elemento('a'); a.setAttribute('href', href); return a; });
    const contenedorTerminal = new Elemento('div');
    const documentElement = new Elemento('html');
    documentElement.scrollHeight = 3000;

    const documento = {
        readyState: 'loading',
        hidden: false,
        documentElement,
        body: new Elemento('body'),
        createElement: (etiqueta) => new Elemento(etiqueta),
        getElementById: (id) => registro.get(id) || new Elemento('div', id),
        querySelector: (selector) => {
            if (selector === '.terminal-container') return contenedorTerminal;
            const m = selector.match(/^\[(data-[\w-]+)="([^"]*)"\]$/);
            if (m) return [...registro.values()].find((el) => el.getAttribute(m[1]) === m[2]) || null;
            return null;
        },
        querySelectorAll: (selector) => {
            if (selector === '.indice-secciones a') return enlacesIndice;
            if (selector === '#calculadora-section input') {
                return [...registro.values()].filter((el) =>
                    el.tagName === 'INPUT' && (el.id.startsWith('calc-')));
            }
            return [];
        },
        addEventListener: (tipo, fn) => {
            if (!oyentesDocumento.has(tipo)) oyentesDocumento.set(tipo, []);
            oyentesDocumento.get(tipo).push(fn);
        }
    };

    // Elementos que index.html ya trae, con sus valores iniciales.
    const crear = (etiqueta, id, valor) => {
        const el = new Elemento(etiqueta, id);
        if (valor !== undefined) el.value = valor;
        return el;
    };
    crear('div', 'bienvenida').hidden = true;
    crear('div', 'panel-despacho').hidden = true;
    crear('div', 'blackout-overlay').classList.add('hidden');
    ['music-toggle', 'blackout-btn', 'modo-toggle', 'modo-estado', 'experiencia-estado',
     'bienvenida-titulo', 'bienvenida-cerrar', 'bienvenida-completa', 'bienvenida-tranquila',
     'bienvenida-calculadora', 'canvas-container', 'view-count', 'watts-count', 'watts-fill',
     'scroll-progress', 'hologram-container', 'osint-info', 'sim-status', 'sim-desc',
     'calc-equipos', 'calc-resultados', 'calc-btn', 'terminal-input', 'terminal-output',
     'terminal-contenedor', 'mision-bateria-valor', 'mision-bateria-barra',
     'mision-bateria-relleno', 'mision-estado', 'mision-iniciar', 'mision-reiniciar',
     'mision-chips', 'mision-expediente-lista', 'mision-dossier',
     'mision-dossier-resumen', 'mision-dossier-aviso', 'mision-descargar',
     'mision-copiar', 'mision-compartir',
     'tab-mision', 'tab-despacho', 'panel-mision',
     'despacho-estado', 'despacho-evento', 'despacho-sectores',
     'despacho-presupuesto-valor', 'despacho-presupuesto-barra',
     'despacho-presupuesto-relleno', 'despacho-iniciar', 'despacho-reiniciar',
     'despacho-confirmar', 'despacho-aviso', 'despacho-consecuencias',
     'despacho-acumulado', 'despacho-parte', 'despacho-parte-resumen',
     'despacho-parte-aviso', 'despacho-descargar', 'despacho-copiar',
     'despacho-compartir', 'despacho-otro',
     'typewriter-text', 'power-switch', 'irradiancia-val', 'temp-val', 'month-name', 'loss-percent',
     'historia', 'datos', 'mapa', 'calculadora-section', 'terminal', 'hero-apagon',
     'apagon-porcentaje', 'apagon-energia', 'apagon-barra', 'apagon-autonomia',
     'apagon-transcurrido', 'apagon-consumo', 'apagon-veredicto', 'apagon-sugerencia',
     'apagon-equipos', 'apagon-bateria-valor', 'apagon-pausa', 'apagon-avanzar',
     'apagon-reiniciar', 'apagon-velocidad', 'apagon-supuestos'].forEach((id) => crear('div', id));
    crear('input', 'apagon-bateria', '5');
    crear('input', 'month-slider', '6');
    crear('input', 'sim-kwp', '2');
    crear('input', 'sim-bat', '5');
    ['calc-horas', 'calc-perdidas', 'calc-descarga', 'calc-margen', 'calc-sol', 'calc-panel-w']
        .forEach((id) => crear('input', id, '0'));
    for (const id of ['paradoxChart', 'nasaChart', 'sectorChart', 'motivationChart']) {
        const envoltorio = new Elemento('div');
        envoltorio.appendChild(crear('canvas', id));
    }

    const observadores = [];
    const sandbox = {
        console, setTimeout, clearTimeout, setInterval, clearInterval,
        document: documento,
        innerWidth: 390, innerHeight: 844, devicePixelRatio: 2, scrollY: 0,
        requestAnimationFrame: () => 1,
        cancelAnimationFrame: () => {}
    };
    sandbox.window = sandbox;
    sandbox.localStorage = almacen;
    sandbox.matchMedia = () => ({ matches: prefiereReducido, addEventListener() {}, addListener() {} });
    sandbox.IntersectionObserver = class {
        constructor(callback) { this.callback = callback; this.observados = []; observadores.push(this); }
        observe(el) { this.observados.push(el); }
    };
    sandbox.addEventListener = () => {};
    if (conThree) {
        const registro3d = { drawRange: null, renders: 0 };
        sandbox.__registro3d = registro3d;
        sandbox.THREE = {
            Scene: class { add() {} },
            PerspectiveCamera: class { constructor() { this.position = {}; } updateProjectionMatrix() {} },
            WebGLRenderer: class {
                constructor() { this.domElement = new Elemento('canvas'); }
                setPixelRatio() {}
                setSize() {}
                render() { registro3d.renders += 1; }
            },
            BufferGeometry: class {
                setAttribute() {}
                setDrawRange(inicio, cantidad) { registro3d.drawRange = cantidad; }
            },
            BufferAttribute: class {},
            PointsMaterial: class { constructor(opciones) { Object.assign(this, opciones); } },
            Points: class { constructor() { this.rotation = { y: 0 }; } }
        };
    }
    if (chartExplota) {
        sandbox.Chart = class { constructor() { throw new Error('CDN roto'); } };
    }
    // Por defecto sin THREE, sin gsap, sin Chart, sin supabase: CDN caídos.

    const codigo = ['data/datos.js', 'calculadora.js', 'clima-grafico.js', 'paradoja-grafico.js', 'mision-terminal.js', 'despacho-terminal.js', 'ruta-guiada.js', 'experiencia.js', 'simulador-apagon.js', 'app.js']
        .map((archivo) => fs.readFileSync(path.join(raiz, archivo), 'utf8'))
        .join('\n;\n');
    vm.runInNewContext(codigo, sandbox, { filename: 'scripts-locales.js' });
    // Disparar DOMContentLoaded en orden de registro (experiencia, app).
    (oyentesDocumento.get('DOMContentLoaded') || []).forEach((fn) => fn());

    return {
        sandbox, documento, registro, enlacesIndice,
        elemento: (id) => registro.get(id),
        observador: () => observadores[0],
        observadores: () => observadores,
        dispararDocumento: (tipo) => (oyentesDocumento.get(tipo) || []).forEach((fn) => fn())
    };
}

function crearAlmacen() {
    const datos = new Map();
    return {
        datos,
        getItem: (clave) => (datos.has(clave) ? datos.get(clave) : null),
        setItem: (clave, valor) => datos.set(clave, String(valor))
    };
}

test('primera visita sin CDN: bienvenida visible y calculadora funcional', () => {
    const almacen = crearAlmacen();
    const pagina = crearPagina({ almacen });

    assert.equal(pagina.elemento('bienvenida').hidden, false, 'la bienvenida se muestra');
    const resultados = pagina.elemento('calc-resultados').innerHTML;
    assert.match(resultados, /kWh/, 'la calculadora calcula sin THREE/GSAP/Chart');
    assert.match(resultados, /5,16/, 'resultado por defecto intacto (5,16 kWh)');
    // Las gráficas avisan en su hueco en vez de romper la página.
    const envoltorio = pagina.elemento('paradoxChart').parentElement;
    assert.ok(envoltorio.children.some((h) => h.className === 'grafica-no-disponible'));
    // El índice marca la primera sección.
    assert.ok(pagina.enlacesIndice[0].classList.contains('activa'));
    assert.equal(pagina.enlacesIndice[0].getAttribute('aria-current'), 'true');

    // Elegir modo tranquilo: se guarda, se cierra y se apaga el sonido.
    pagina.elemento('bienvenida-tranquila').disparar('click');
    assert.equal(pagina.elemento('bienvenida').hidden, true);
    assert.equal(almacen.getItem('termodinamica-modo-v1'), 'tranquilo');
    assert.equal(almacen.getItem('termodinamica-bienvenida-v1'), 'vista');
    assert.ok(pagina.documento.documentElement.classList.contains('modo-tranquilo'));
    assert.equal(pagina.elemento('music-toggle').disabled, true, 'sin sonido en modo tranquilo');
    assert.equal(pagina.elemento('modo-toggle').getAttribute('aria-pressed'), 'true');
    // El testimonio se lee entero, sin typewriter.
    assert.equal(pagina.elemento('typewriter-text').textContent, DATOS.testimonios.textos[0]);
});

test('segunda visita: no hay bienvenida y el modo tranquilo persiste', () => {
    const almacen = crearAlmacen();
    almacen.setItem('termodinamica-modo-v1', 'tranquilo');
    almacen.setItem('termodinamica-bienvenida-v1', 'vista');
    const pagina = crearPagina({ almacen });

    assert.equal(pagina.elemento('bienvenida').hidden, true);
    assert.ok(pagina.documento.documentElement.classList.contains('modo-tranquilo'));
    assert.equal(pagina.elemento('modo-toggle').getAttribute('aria-pressed'), 'true');
    assert.equal(pagina.elemento('music-toggle').disabled, true);
    assert.match(pagina.elemento('calc-resultados').innerHTML, /kWh/);

    // El índice sigue la sección visible.
    pagina.observador().callback([{ isIntersecting: true, target: { id: 'mapa' } }]);
    const enlaceMapa = pagina.enlacesIndice[2];
    assert.ok(enlaceMapa.classList.contains('activa'));
    assert.equal(enlaceMapa.getAttribute('aria-current'), 'true');
    assert.equal(pagina.enlacesIndice[0].getAttribute('aria-current'), null);

    // La ruta guiada marca la capa visitada y guarda el progreso.
    const obsRuta = pagina.observadores().find((o) => o.observados.length === 12);
    assert.ok(obsRuta, 'la ruta observa las 12 capas');
    obsRuta.callback([{ isIntersecting: true, target: { id: 'mapa' } }]);
    assert.equal(pagina.elemento('ruta-mini').textContent, '1/12');
    assert.match(almacen.getItem('termodinamica-ruta-v1'), /mapa/);

    // Y el modo se puede cambiar en cualquier momento.
    pagina.elemento('modo-toggle').disparar('click');
    assert.equal(almacen.getItem('termodinamica-modo-v1'), 'completa');
    assert.equal(pagina.elemento('music-toggle').disabled, false);
    pagina.elemento('modo-toggle').disparar('click'); // vuelve a tranquilo: sin temporizadores vivos
    assert.equal(almacen.getItem('termodinamica-modo-v1'), 'tranquilo');
});

test('prefers-reduced-motion manda aunque el modo sea completa', () => {
    const almacen = crearAlmacen();
    almacen.setItem('termodinamica-modo-v1', 'completa');
    almacen.setItem('termodinamica-bienvenida-v1', 'vista');
    const pagina = crearPagina({ almacen, prefiereReducido: true });

    assert.ok(pagina.documento.documentElement.classList.contains('movimiento-reducido'));
    assert.equal(pagina.sandbox.TermodinamicaExperiencia.movimientoReducido(), true);
    assert.equal(pagina.sandbox.TermodinamicaExperiencia.esTranquilo(), false);
    // El sonido sigue siendo decisión manual: no se desactiva.
    assert.equal(pagina.elemento('music-toggle').disabled, false);
    assert.equal(pagina.elemento('typewriter-text').textContent, DATOS.testimonios.textos[0]);
    assert.match(pagina.elemento('calc-resultados').innerHTML, /kWh/);
});

test('con Three.js: 2000 partículas en completa, 350 y quietas en tranquilo', () => {
    const almacen = crearAlmacen();
    almacen.setItem('termodinamica-bienvenida-v1', 'vista');
    const pagina = crearPagina({ almacen, conThree: true });
    const registro3d = pagina.sandbox.__registro3d;

    assert.equal(registro3d.drawRange, 2000);
    // Ocultar la pestaña pausa el bucle; al volver se reanuda.
    pagina.documento.hidden = true;
    pagina.dispararDocumento('visibilitychange');
    pagina.documento.hidden = false;
    pagina.dispararDocumento('visibilitychange');

    pagina.elemento('modo-toggle').disparar('click'); // a tranquilo
    assert.equal(registro3d.drawRange, 350, 'menos partículas en modo tranquilo');
    assert.ok(registro3d.renders > 0, 'se pinta un fotograma quieto');
    assert.match(pagina.elemento('calc-resultados').innerHTML, /kWh/);
    // Sin temporizadores del typewriter vivos al terminar el test.
    assert.equal(pagina.elemento('typewriter-text').textContent, DATOS.testimonios.textos[0]);
});

test('si Chart.js explota al construirse, la calculadora sigue viva', () => {
    const almacen = crearAlmacen();
    almacen.setItem('termodinamica-bienvenida-v1', 'vista');
    almacen.setItem('termodinamica-modo-v1', 'tranquilo');
    const pagina = crearPagina({ almacen, chartExplota: true });

    assert.match(pagina.elemento('calc-resultados').innerHTML, /5,16/);
    const envoltorio = pagina.elemento('nasaChart').parentElement;
    assert.ok(envoltorio.children.some((h) => h.className === 'grafica-no-disponible'));
    // El control de meses actualiza la lectura aunque no haya gráfica.
    const slider = pagina.elemento('month-slider');
    slider.value = '0';
    slider.disparar('input');
    assert.equal(pagina.elemento('month-name').textContent, DATOS.climaNasa.meses[0].nombre);
});

test('apagón en vivo (funciones puras): descarga, autonomía y sacrificio', () => {
    // Batería mínima de la calculadora por defecto: 5,15625 kWh, 80 % / 20 %.
    const util = apagonPuro.energiaUtilWh(5.15625, 80, 20);
    assert.ok(Math.abs(util - 3300) < 1e-6, 'útil = 3300 Wh');
    assert.ok(Math.abs(apagonPuro.autonomiaHoras(util, 275) - 12) < 1e-9);
    assert.equal(apagonPuro.autonomiaHoras(util, 0), Infinity);
    assert.equal(apagonPuro.descargar(3300, 275, 12), 0);
    assert.equal(apagonPuro.descargar(3300, 0, 100), 3300);
    assert.equal(apagonPuro.formatearDuracion(26.4), '26 h 24 min');
    assert.equal(apagonPuro.formatearDuracion(0.5), '30 min');
    const sacrificio = apagonPuro.mejorSacrificio([
        { id: 'refrigerador', nombre: 'Refrigerador', wattsTotales: 150 },
        { id: 'ventilador', nombre: 'Ventilador', wattsTotales: 60 },
        { id: 'router', nombre: 'Router / internet', wattsTotales: 10 }
    ], 3300, 275);
    assert.equal(sacrificio.id, 'refrigerador');
    assert.ok(Math.abs(sacrificio.gananciaHoras - 14.4) < 1e-9, '+14,4 h al apagarlo');
    assert.throws(() => apagonPuro.energiaUtilWh(0, 80, 20), RangeError);
});

test('apagón en vivo en modo tranquilo: por pasos, decisión inmediata y sincronía', () => {
    const almacen = crearAlmacen();
    almacen.setItem('termodinamica-modo-v1', 'tranquilo');
    almacen.setItem('termodinamica-bienvenida-v1', 'vista');
    const pagina = crearPagina({ almacen });

    pagina.elemento('hero-apagon').disparar('click');
    assert.equal(pagina.elemento('blackout-overlay').classList.contains('hidden'), false);
    const sim = pagina.sandbox.SimuladorApagon;
    let estado = sim.estado();
    assert.equal(estado.activo, true);
    assert.equal(estado.porPasos, true, 'en tranquilo no se descarga solo');
    assert.equal(estado.consumoW, 275);
    assert.ok(Math.abs(estado.autonomiaHoras - 12) < 1e-6, 'autonomía = objetivo al entrar');
    assert.equal(pagina.elemento('apagon-porcentaje').textContent, '100 %');
    assert.equal(pagina.elemento('apagon-autonomia').textContent, '12 h');
    assert.match(pagina.elemento('apagon-sugerencia').textContent, /Refrigerador/);
    assert.equal(pagina.elemento('apagon-equipos').children.length, DATOS.calculadora.equipos.length);

    // Apagar el refrigerador: respuesta inmediata y calculadora sincronizada.
    const botonRefrigerador = pagina.elemento('apagon-equipos').children
        .find((b) => b.getAttribute('data-apagon-equipo') === 'refrigerador');
    botonRefrigerador.disparar('click');
    estado = sim.estado();
    assert.equal(estado.consumoW, 125);
    assert.ok(Math.abs(estado.autonomiaHoras - 26.4) < 1e-9, 'de 12 h a 26,4 h al instante');
    assert.equal(pagina.elemento('apagon-autonomia').textContent, '26 h 24 min');
    assert.match(pagina.elemento('apagon-sugerencia').textContent, /Ventilador/);
    assert.equal(pagina.elemento('calc-sel-refrigerador').checked, false);
    assert.match(pagina.elemento('calc-resultados').innerHTML, /125 W/);

    // Avanzar por pasos: 1 hora simulada a 125 W.
    pagina.elemento('apagon-avanzar').disparar('click');
    estado = sim.estado();
    assert.equal(estado.transcurridoH, 1);
    assert.ok(Math.abs(estado.energiaWh - 3175) < 1e-6);
    assert.equal(pagina.elemento('apagon-porcentaje').textContent, '96 %');
    assert.equal(pagina.elemento('apagon-autonomia').textContent, '25 h 24 min');
    assert.match(pagina.elemento('apagon-veredicto').textContent, /cubres tu objetivo/);

    // Restaurar detiene la simulación.
    pagina.elemento('power-switch').disparar('click');
    assert.equal(pagina.elemento('blackout-overlay').classList.contains('hidden'), true);
    assert.equal(sim.estado().activo, false);
});

test('apagón en vivo en experiencia completa: la batería se descarga sola', async () => {
    const almacen = crearAlmacen();
    almacen.setItem('termodinamica-bienvenida-v1', 'vista');
    const pagina = crearPagina({ almacen });
    pagina.elemento('blackout-btn').disparar('click');
    const sim = pagina.sandbox.SimuladorApagon;
    const energiaInicial = sim.estado().energiaWh;
    assert.equal(sim.estado().porPasos, false);
    await new Promise((resolve) => setTimeout(resolve, 650));
    const estado = sim.estado();
    assert.ok(estado.energiaWh < energiaInicial, 'la batería baja en vivo');
    assert.ok(estado.transcurridoH > 0.1, 'el reloj simulado avanza (15 min/s)');
    pagina.elemento('power-switch').disparar('click');
    assert.equal(sim.estado().activo, false);
    pagina.elemento('modo-toggle').disparar('click'); // tranquilo: sin temporizadores vivos
});
