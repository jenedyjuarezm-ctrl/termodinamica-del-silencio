// simulador-apagon.js — El apagón en vivo, conectado con la calculadora.
//
// Al simular el apagón, una batería se descarga en tiempo real según los
// equipos elegidos en la calculadora de autonomía (mismos vatios,
// cantidades, pérdidas y descarga útil; matemática de calculadora.js).
// La persona puede apagar/encender equipos en vivo y ver al instante
// cuánto se alarga la autonomía, qué equipo conviene sacrificar y si
// llega a su objetivo de horas. Apagar un equipo aquí también lo
// desmarca en la calculadora, para que la decisión se conserve al salir.
//
// Velocidad: 1 segundo real = 15 minutos simulados (12 h en 48 s), con
// pausa, reinicio y salto de +1 hora. En modo tranquilo o con
// prefers-reduced-motion no hay descarga automática: se avanza por
// pasos con el botón «+1 hora» y cada acción actualiza al instante.
// Sin sonido propio: el único audio del sitio sigue siendo el botón de
// música, que el apagón pausa y el modo tranquilo desactiva.
//
// Batería inicial: el mínimo orientativo que calcula la calculadora
// para los equipos y horas elegidos (así, al entrar, la autonomía es
// exactamente el objetivo y cada sacrificio se ve como ganancia). El
// tamaño se puede cambiar en vivo con el control de kWh.
const SimuladorApagon = (() => {
    const HORAS_SIMULADAS_POR_SEGUNDO = 0.25; // 15 min simulados por segundo real

    // --- Funciones puras (testeables en Node) ---
    function esFinito(x) { return typeof x === 'number' && Number.isFinite(x); }

    // Energía que la batería entrega de verdad a los equipos, con el
    // mismo modelo de calculadora.js: nominal × descarga útil ×
    // (1 − pérdidas).
    function energiaUtilWh(bateriaKwh, descargaUtilPct, perdidasPct) {
        if (!esFinito(bateriaKwh) || bateriaKwh <= 0) throw new RangeError('La batería debe ser mayor que 0 kWh.');
        if (!esFinito(descargaUtilPct) || descargaUtilPct <= 0 || descargaUtilPct > 100) throw new RangeError('La descarga útil debe estar entre 0 y 100 %.');
        if (!esFinito(perdidasPct) || perdidasPct < 0 || perdidasPct >= 100) throw new RangeError('Las pérdidas deben estar entre 0 y 100 %.');
        return bateriaKwh * 1000 * (descargaUtilPct / 100) * (1 - perdidasPct / 100);
    }

    function autonomiaHoras(energiaWh, consumoW) {
        if (!esFinito(energiaWh) || energiaWh <= 0) return 0;
        if (!esFinito(consumoW) || consumoW <= 0) return Infinity;
        return energiaWh / consumoW;
    }

    function descargar(energiaWh, consumoW, horasSimuladas) {
        if (!esFinito(horasSimuladas) || horasSimuladas < 0) throw new RangeError('Las horas simuladas no pueden ser negativas.');
        if (!esFinito(energiaWh) || energiaWh <= 0) return 0;
        if (!esFinito(consumoW) || consumoW <= 0) return energiaWh;
        return Math.max(0, energiaWh - consumoW * horasSimuladas);
    }

    function formatearDuracion(horas) {
        if (!esFinito(horas)) return 'sin límite (sin consumo)';
        if (horas <= 0) return '0 min';
        const minutosTotales = Math.round(horas * 60);
        const h = Math.floor(minutosTotales / 60);
        const m = minutosTotales % 60;
        if (h === 0) return m + ' min';
        return m === 0 ? h + ' h' : h + ' h ' + m + ' min';
    }

    // Qué equipo encendido conviene apagar para ganar más autonomía.
    // equipos: [{ id, nombre, wattsTotales }] solo encendidos.
    function mejorSacrificio(equiposEncendidos, energiaWh, consumoW) {
        if (!Array.isArray(equiposEncendidos) || consumoW <= 0 || energiaWh <= 0) return null;
        const autonomiaActual = autonomiaHoras(energiaWh, consumoW);
        let mejor = null;
        for (const equipo of equiposEncendidos) {
            if (!equipo || !(equipo.wattsTotales > 0)) continue;
            const resultante = autonomiaHoras(energiaWh, consumoW - equipo.wattsTotales);
            const ganancia = resultante - autonomiaActual;
            if (!mejor || ganancia > mejor.gananciaHoras) {
                mejor = {
                    id: equipo.id, nombre: equipo.nombre,
                    gananciaHoras: ganancia, autonomiaResultanteHoras: resultante
                };
            }
        }
        return mejor;
    }

    const api = {
        HORAS_SIMULADAS_POR_SEGUNDO,
        energiaUtilWh, autonomiaHoras, descargar, formatearDuracion, mejorSacrificio
    };
    if (typeof document === 'undefined' || typeof window === 'undefined') return api;

    // --- Capa DOM ---
    const experiencia = window.TermodinamicaExperiencia || {
        esTranquilo: () => false,
        movimientoReducido: () => typeof window.matchMedia === 'function'
            && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        alCambiar: () => {}
    };
    const fmt = (n, dec) => n.toLocaleString('es-ES', { minimumFractionDigits: dec, maximumFractionDigits: dec });

    const estadoSim = {
        activo: false, pausado: false, agotada: false,
        bateriaKwh: 0, energiaUtilTotalWh: 0, energiaWh: 0,
        objetivoHoras: 12, perdidasPct: 20, descargaUtilPct: 80,
        transcurridoH: 0, equipos: [], intervalo: null, ultimoTick: null
    };

    const el = (id) => document.getElementById(id);
    const numeroDe = (id, respaldo) => {
        const campo = el(id);
        const valor = campo ? parseFloat(campo.value) : NaN;
        return Number.isFinite(valor) ? valor : respaldo;
    };

    function consumoActualW() {
        const equipos = estadoSim.equipos.map((e) => ({
            seleccionado: e.encendido, watts: e.watts, cantidad: e.cantidad
        }));
        if (typeof CalculadoraAutonomia !== 'undefined') {
            try { return CalculadoraAutonomia.potenciaSeleccionadaW(equipos); } catch (e) { /* sigue abajo */ }
        }
        return equipos.reduce((total, e) => total + (e.seleccionado ? e.watts * e.cantidad : 0), 0);
    }

    function leerCalculadora() {
        const hayDatos = typeof DATOS !== 'undefined' && !!DATOS;
        const parametros = hayDatos ? DATOS.calculadora.parametros : {};
        estadoSim.objetivoHoras = numeroDe('calc-horas', parametros.horasApagon || 12);
        estadoSim.perdidasPct = numeroDe('calc-perdidas', parametros.perdidasPct ?? 20);
        estadoSim.descargaUtilPct = numeroDe('calc-descarga', parametros.descargaUtilPct ?? 80);
        const margenPct = numeroDe('calc-margen', parametros.margenPct ?? 25);
        const horasSolPico = numeroDe('calc-sol', parametros.horasSolPico || 4.5);
        const wattsPorPanel = numeroDe('calc-panel-w', parametros.wattsPorPanel || 550);

        estadoSim.equipos = (hayDatos ? DATOS.calculadora.equipos : []).map((equipo) => {
            const casilla = el('calc-sel-' + equipo.id);
            return {
                id: equipo.id,
                nombre: equipo.nombre,
                watts: numeroDe('calc-w-' + equipo.id, equipo.watts),
                cantidad: numeroDe('calc-cant-' + equipo.id, equipo.cantidad),
                encendido: casilla ? !!casilla.checked : !!equipo.seleccionado
            };
        });

        // Batería inicial: mínimo orientativo de la calculadora.
        let bateria = 0;
        if (typeof CalculadoraAutonomia !== 'undefined' && estadoSim.equipos.length) {
            try {
                const r = CalculadoraAutonomia.calcularAutonomia({
                    equipos: estadoSim.equipos.map((e) => ({
                        nombre: e.nombre, seleccionado: e.encendido, watts: e.watts, cantidad: e.cantidad
                    })),
                    horasApagon: estadoSim.objetivoHoras,
                    perdidasPct: estadoSim.perdidasPct,
                    descargaUtilPct: estadoSim.descargaUtilPct,
                    margenPct, horasSolPico, wattsPorPanel
                });
                bateria = r.bateriaKwh.minimo;
            } catch (e) { bateria = 0; }
        }
        if (!(bateria > 0)) bateria = numeroDe('sim-bat', 5) || 5;
        estadoSim.bateriaKwh = bateria;
    }

    function recalcularEnergiaTotal(conservarPorcentaje) {
        const porcentaje = conservarPorcentaje && estadoSim.energiaUtilTotalWh > 0
            ? estadoSim.energiaWh / estadoSim.energiaUtilTotalWh : 1;
        estadoSim.energiaUtilTotalWh = energiaUtilWh(
            estadoSim.bateriaKwh, estadoSim.descargaUtilPct, estadoSim.perdidasPct);
        estadoSim.energiaWh = estadoSim.energiaUtilTotalWh * porcentaje;
        if (estadoSim.energiaWh > 0) estadoSim.agotada = false;
    }

    function construirBotonesEquipos() {
        const contenedor = el('apagon-equipos');
        if (!contenedor) return;
        contenedor.innerHTML = '';
        estadoSim.equipos.forEach((equipo) => {
            const boton = document.createElement('button');
            boton.type = 'button';
            boton.className = 'apagon-equipo';
            boton.setAttribute('data-apagon-equipo', equipo.id);
            boton.addEventListener('click', () => alternarEquipo(equipo.id));
            contenedor.appendChild(boton);
        });
    }

    function sincronizarCalculadora(equipo) {
        const casilla = el('calc-sel-' + equipo.id);
        if (!casilla) return;
        casilla.checked = equipo.encendido;
        try {
            casilla.dispatchEvent(new Event('input', { bubbles: true }));
        } catch (e) {
            if (typeof casilla.disparar === 'function') casilla.disparar('input');
        }
    }

    function alternarEquipo(id) {
        const equipo = estadoSim.equipos.find((e) => e.id === id);
        if (!equipo) return;
        equipo.encendido = !equipo.encendido;
        sincronizarCalculadora(equipo);
        renderizar(); // respuesta inmediata: autonomía y consejo al instante
    }

    function avanzar(horasSimuladas) {
        if (!estadoSim.activo || estadoSim.agotada || !(horasSimuladas > 0)) return;
        const consumo = consumoActualW();
        const energiaAntes = estadoSim.energiaWh;
        estadoSim.energiaWh = descargar(energiaAntes, consumo, horasSimuladas);
        // Si se agota a mitad del paso, el reloj solo avanza hasta ahí.
        const horasReales = consumo > 0
            ? Math.min(horasSimuladas, energiaAntes / consumo) : horasSimuladas;
        estadoSim.transcurridoH += horasReales;
        if (estadoSim.energiaWh <= 0 && consumo > 0) {
            estadoSim.agotada = true;
            detenerIntervalo();
        }
        renderizar();
    }

    function detenerIntervalo() {
        if (estadoSim.intervalo !== null) {
            clearInterval(estadoSim.intervalo);
            estadoSim.intervalo = null;
        }
        estadoSim.ultimoTick = null;
    }

    function arrancarIntervalo() {
        detenerIntervalo();
        if (!estadoSim.activo || estadoSim.pausado || estadoSim.agotada) return;
        if (experiencia.movimientoReducido() || document.hidden) return; // por pasos
        estadoSim.ultimoTick = Date.now();
        estadoSim.intervalo = setInterval(() => {
            const ahora = Date.now();
            const dtSegundos = Math.min(1, Math.max(0, (ahora - estadoSim.ultimoTick) / 1000));
            estadoSim.ultimoTick = ahora;
            avanzar(dtSegundos * HORAS_SIMULADAS_POR_SEGUNDO);
        }, 250);
    }

    function renderizar() {
        const consumo = consumoActualW();
        const autonomia = autonomiaHoras(estadoSim.energiaWh, consumo);
        const porcentaje = estadoSim.energiaUtilTotalWh > 0
            ? Math.max(0, Math.min(100, (estadoSim.energiaWh / estadoSim.energiaUtilTotalWh) * 100)) : 0;
        const totalProyectado = estadoSim.transcurridoH + autonomia;

        const poner = (id, texto) => { const nodo = el(id); if (nodo) nodo.textContent = texto; };
        poner('apagon-porcentaje', Math.round(porcentaje) + ' %');
        poner('apagon-energia', fmt(estadoSim.energiaWh / 1000, 2) + ' de '
            + fmt(estadoSim.energiaUtilTotalWh / 1000, 2) + ' kWh útiles');
        poner('apagon-autonomia', estadoSim.agotada ? '0 min' : formatearDuracion(autonomia));
        poner('apagon-transcurrido', formatearDuracion(estadoSim.transcurridoH));
        poner('apagon-consumo', fmt(consumo, 0) + ' W');
        poner('apagon-bateria-valor', fmt(estadoSim.bateriaKwh, 2) + ' kWh nominales');
        poner('apagon-supuestos', 'Batería inicial: el mínimo orientativo de tu calculadora. '
            + 'Pérdidas ' + fmt(estadoSim.perdidasPct, 0) + ' % y descarga útil '
            + fmt(estadoSim.descargaUtilPct, 0) + ' % heredados de la calculadora; '
            + 'cada equipo consume sus vatios de forma constante (mismo modelo).');
        poner('apagon-velocidad', experiencia.movimientoReducido()
            ? 'Modo tranquilo / movimiento reducido: la batería no se descarga sola; avanza por pasos con «+1 hora» y apaga equipos para ver el efecto al instante.'
            : 'En vivo: 1 segundo real = 15 minutos simulados. Pausa, salta +1 hora o apaga equipos y mira cómo responde la autonomía.');

        const barra = el('apagon-barra');
        if (barra) {
            barra.style.width = porcentaje.toFixed(1) + '%';
            barra.className = 'apagon-barra-relleno '
                + (porcentaje > 50 ? 'nivel-alto' : porcentaje > 25 ? 'nivel-medio'
                    : porcentaje > 10 ? 'nivel-bajo' : 'nivel-critico');
        }

        let veredicto;
        if (estadoSim.agotada) {
            veredicto = '🔋 Batería agotada tras ' + formatearDuracion(estadoSim.transcurridoH)
                + ' simuladas. Apaga equipos y pulsa «Reiniciar» para probar otra decisión, o restaura la energía.';
        } else if (consumo <= 0) {
            veredicto = 'Sin consumo: la batería no se descarga. Enciende un equipo para ver cuánto cuesta en horas.';
        } else if (totalProyectado >= estadoSim.objetivoHoras) {
            veredicto = '✅ Con este consumo cubres tu objetivo de ' + formatearDuracion(estadoSim.objetivoHoras)
                + ': llegarías a ' + formatearDuracion(totalProyectado) + ' desde el corte.';
        } else {
            veredicto = '⚠️ Con este consumo no llegas a ' + formatearDuracion(estadoSim.objetivoHoras)
                + ': te faltan ' + formatearDuracion(estadoSim.objetivoHoras - totalProyectado)
                + '. Apaga algo ahora y mira cómo cambia.';
        }
        poner('apagon-veredicto', veredicto);

        const sacrificio = estadoSim.agotada ? null : mejorSacrificio(
            estadoSim.equipos.filter((e) => e.encendido)
                .map((e) => ({ id: e.id, nombre: e.nombre, wattsTotales: e.watts * e.cantidad })),
            estadoSim.energiaWh, consumo);
        poner('apagon-sugerencia', !sacrificio ? '' : !Number.isFinite(sacrificio.gananciaHoras)
            ? 'Mayor ganancia inmediata: apagar ' + sacrificio.nombre + ' dejaría de descargar la batería.'
            : 'Mayor ganancia inmediata: apagar ' + sacrificio.nombre
                + ' te daría +' + formatearDuracion(sacrificio.gananciaHoras) + ' de autonomía.');

        const contenedor = el('apagon-equipos');
        if (contenedor && contenedor.children) {
            Array.prototype.forEach.call(contenedor.children, (boton) => {
                const equipo = estadoSim.equipos.find((e) => e.id === boton.getAttribute('data-apagon-equipo'));
                if (!equipo) return;
                boton.className = 'apagon-equipo ' + (equipo.encendido ? 'encendido' : 'apagado');
                boton.setAttribute('aria-pressed', equipo.encendido ? 'true' : 'false');
                boton.setAttribute('aria-label', (equipo.encendido ? 'Apagar ' : 'Encender ') + equipo.nombre
                    + ' (' + fmt(equipo.watts * equipo.cantidad, 0) + ' W)');
                boton.textContent = (equipo.encendido ? '🟠 ' : '⚫ ') + equipo.nombre
                    + ' · ' + fmt(equipo.watts * equipo.cantidad, 0) + ' W · '
                    + (equipo.encendido ? 'ENCENDIDO' : 'APAGADO');
            });
        }

        const btnPausa = el('apagon-pausa');
        if (btnPausa) {
            const porPasos = experiencia.movimientoReducido();
            btnPausa.disabled = porPasos || estadoSim.agotada;
            btnPausa.textContent = porPasos ? '⏸ Por pasos' : estadoSim.pausado ? '▶ Reanudar' : '⏸ Pausar';
        }
    }

    function iniciar() {
        leerCalculadora();
        estadoSim.activo = true;
        estadoSim.pausado = false;
        estadoSim.agotada = false;
        estadoSim.transcurridoH = 0;
        recalcularEnergiaTotal(false);
        const slider = el('apagon-bateria');
        if (slider) {
            slider.setAttribute('max', String(Math.max(20, Math.ceil(estadoSim.bateriaKwh * 1.5))));
            slider.value = estadoSim.bateriaKwh.toFixed(2);
        }
        construirBotonesEquipos();
        renderizar();
        arrancarIntervalo();
    }

    function reiniciar() {
        if (!estadoSim.activo) { iniciar(); return; }
        estadoSim.pausado = false;
        estadoSim.agotada = false;
        estadoSim.transcurridoH = 0;
        recalcularEnergiaTotal(false);
        renderizar();
        arrancarIntervalo();
    }

    function detener() {
        estadoSim.activo = false;
        detenerIntervalo();
    }

    function estado() {
        const consumo = consumoActualW();
        return {
            activo: estadoSim.activo,
            pausado: estadoSim.pausado,
            agotada: estadoSim.agotada,
            porPasos: experiencia.movimientoReducido(),
            bateriaKwh: estadoSim.bateriaKwh,
            energiaWh: estadoSim.energiaWh,
            energiaUtilTotalWh: estadoSim.energiaUtilTotalWh,
            consumoW: consumo,
            autonomiaHoras: autonomiaHoras(estadoSim.energiaWh, consumo),
            transcurridoH: estadoSim.transcurridoH,
            objetivoHoras: estadoSim.objetivoHoras
        };
    }

    function iniciarControles() {
        const btnPausa = el('apagon-pausa');
        if (btnPausa) btnPausa.addEventListener('click', () => {
            estadoSim.pausado = !estadoSim.pausado;
            if (estadoSim.pausado) detenerIntervalo(); else arrancarIntervalo();
            renderizar();
        });
        const btnAvanzar = el('apagon-avanzar');
        if (btnAvanzar) btnAvanzar.addEventListener('click', () => avanzar(1));
        const btnReiniciar = el('apagon-reiniciar');
        if (btnReiniciar) btnReiniciar.addEventListener('click', reiniciar);
        const slider = el('apagon-bateria');
        if (slider) slider.addEventListener('input', () => {
            const valor = parseFloat(slider.value);
            if (!(valor > 0)) return;
            estadoSim.bateriaKwh = valor;
            recalcularEnergiaTotal(true);
            renderizar();
        });
        const btnHero = el('hero-apagon');
        if (btnHero) btnHero.addEventListener('click', () => {
            const btnApagon = el('blackout-btn');
            if (btnApagon && typeof btnApagon.click === 'function') btnApagon.click();
        });
    }

    experiencia.alCambiar(() => {
        if (!estadoSim.activo) return;
        if (experiencia.movimientoReducido()) detenerIntervalo();
        else arrancarIntervalo();
        renderizar();
    });
    document.addEventListener('visibilitychange', () => {
        if (!estadoSim.activo) return;
        if (document.hidden) detenerIntervalo();
        else arrancarIntervalo();
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', iniciarControles);
    } else {
        iniciarControles();
    }

    return Object.assign(api, { iniciar, detener, reiniciar, avanzar, alternarEquipo, estado });
})();

if (typeof window !== 'undefined') window.SimuladorApagon = SimuladorApagon;
if (typeof module !== 'undefined' && module.exports) module.exports = SimuladorApagon;
