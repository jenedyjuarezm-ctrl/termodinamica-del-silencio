// despacho-terminal.js — «Turno de despacho», segundo modo de la terminal.
//
// La idea de Jenedy: mucha gente se queja y ofende a los de la empresa
// eléctrica por la distribución; este modo pone a esa persona en la silla
// de quien reparte una noche con energía insuficiente. El objetivo es
// empatía y comprensión del dilema, NO culpar a la ciudadanía ni gamificar
// el sufrimiento: no hay puntuación de ganar/perder ni nota moral, solo un
// parte descriptivo al amanecer.
//
// SIMULACIÓN ILUSTRATIVA: rondas, eventos, demandas y unidades son un
// escenario inventado para sentir el dilema; no son datos de despacho
// reales ni cifras oficiales. El contexto que sí documenta la página es
// la generación en caída y los apagones largos (capas 2 y 3).
//
// Funciones puras, sin DOM y sin dependencias, testeables con Node.
// En el navegador queda como `DespachoTerminal`; app.js solo cablea el DOM.
const DespachoTerminal = (() => {
    const CLAVE_ALMACEN = 'termodinamica-despacho-v1';
    const ETIQUETA_ILUSTRATIVA = 'Escenario ilustrativo: no son datos de despacho reales.';
    const UNIDAD = 'unidades de energía (ilustrativas)';
    const REFLEXION_CIERRE = 'Con energía insuficiente no existe reparto que deje a todos encendidos. '
        + 'La queja de quien pasa la noche a oscuras se entiende; el problema de fondo es que no alcanza.';

    const SECTORES = [
        { id: 'hospitales', nombre: 'Hospitales', icono: '🏥', vital: true },
        { id: 'agua', nombre: 'Bombeo de agua', icono: '💧', vital: true },
        { id: 'barrios', nombre: 'Barrios (hogares)', icono: '🏠', vital: false },
        { id: 'industria', nombre: 'Industria', icono: '🏭', vital: false },
        { id: 'alumbrado', nombre: 'Alumbrado público', icono: '💡', vital: false }
    ];

    // 4 tramos de 3 horas. En todos, disponible < demanda total: el dilema
    // es estructural, no un error de quien reparte.
    const RONDAS = [
        {
            tramo: '18:00–21:00',
            titulo: 'Comienza tu turno',
            evento: 'Cae la tarde y todo el mundo enciende a la vez: cocinar, bañarse, el ventilador. '
                + 'La energía disponible no cubre la demanda de esta noche. Tú decides el reparto.',
            disponible: 78,
            demandas: { hospitales: 18, agua: 14, barrios: 42, industria: 20, alumbrado: 10 }
        },
        {
            tramo: '21:00–00:00',
            titulo: 'Una planta sale de servicio',
            evento: '⚠️ Una planta sale de servicio y el calor aprieta: los hogares piden más justo cuando hay menos. '
                + 'Hay que rehacer el reparto con lo que queda.',
            disponible: 64,
            demandas: { hospitales: 18, agua: 14, barrios: 48, industria: 20, alumbrado: 10 }
        },
        {
            tramo: '00:00–03:00',
            titulo: 'La madrugada',
            evento: 'La industria baja su ritmo y algunos hogares duermen, pero la planta sigue fuera. '
                + 'La noche es larga y sigue sin alcanzar para todos.',
            disponible: 58,
            demandas: { hospitales: 18, agua: 12, barrios: 38, industria: 12, alumbrado: 10 }
        },
        {
            tramo: '03:00–06:00',
            titulo: 'Vuelve parte de una planta',
            evento: 'Una planta vuelve parcialmente antes del amanecer. Hay algo más de energía, '
                + 'y el bombeo pide llenar los tanques antes de que la ciudad despierte.',
            disponible: 72,
            demandas: { hospitales: 18, agua: 16, barrios: 36, industria: 16, alumbrado: 8 }
        }
    ];
    const HORAS_POR_RONDA = 3;

    const sectorPorId = (id) => SECTORES.find((s) => s.id === id) || null;
    const demandaTotal = (ronda) => SECTORES.reduce((suma, s) => suma + ronda.demandas[s.id], 0);
    const formatear = (numero, decimales = 1) => Number(numero).toFixed(decimales).replace('.', ',');

    function estadoInicial() {
        return {
            fase: 'sin-iniciar', // sin-iniciar | en-curso | amanecer
            ronda: 0,
            asignaciones: {},
            historial: [],
            turnosCompletados: 0,
            ultimoParte: null
        };
    }

    // Reparto de partida de cada ronda: servicios vitales cubiertos y el
    // resto proporcional a la demanda. Es solo un punto de partida que la
    // persona puede cambiar; no es «la respuesta correcta».
    function asignacionSugerida(ronda) {
        const asignaciones = {};
        let restante = ronda.disponible;
        SECTORES.filter((s) => s.vital).forEach((s) => {
            asignaciones[s.id] = Math.min(ronda.demandas[s.id], restante);
            restante -= asignaciones[s.id];
        });
        const otros = SECTORES.filter((s) => !s.vital);
        const demandaOtros = otros.reduce((suma, s) => suma + ronda.demandas[s.id], 0);
        otros.forEach((s) => {
            asignaciones[s.id] = demandaOtros > 0
                ? Math.min(ronda.demandas[s.id], Math.floor(restante * ronda.demandas[s.id] / demandaOtros))
                : 0;
        });
        // Repartir el redondeo sobrante donde aún quepa.
        let libre = ronda.disponible - SECTORES.reduce((suma, s) => suma + asignaciones[s.id], 0);
        for (const s of SECTORES) {
            if (libre <= 0) break;
            const cabe = Math.min(libre, ronda.demandas[s.id] - asignaciones[s.id]);
            asignaciones[s.id] += cabe;
            libre -= cabe;
        }
        return asignaciones;
    }

    function iniciar(estado) {
        const base = estado || estadoInicial();
        return {
            ...base,
            fase: 'en-curso',
            ronda: 0,
            asignaciones: asignacionSugerida(RONDAS[0]),
            historial: []
        };
    }

    function reiniciar(estado) {
        const base = estado || estadoInicial();
        return {
            ...estadoInicial(),
            turnosCompletados: base.turnosCompletados || 0,
            ultimoParte: base.ultimoParte || null
        };
    }

    function presupuesto(estado) {
        const ronda = RONDAS[Math.min(estado.ronda, RONDAS.length - 1)];
        const asignado = SECTORES.reduce((suma, s) => suma + (estado.asignaciones[s.id] || 0), 0);
        return {
            disponible: ronda.disponible,
            demandaTotal: demandaTotal(ronda),
            asignado,
            libre: ronda.disponible - asignado,
            deficit: demandaTotal(ronda) - ronda.disponible
        };
    }

    function cobertura(estado, sectorId) {
        const ronda = RONDAS[Math.min(estado.ronda, RONDAS.length - 1)];
        const demanda = ronda.demandas[sectorId];
        return demanda > 0 ? Math.round(100 * (estado.asignaciones[sectorId] || 0) / demanda) : 100;
    }

    function estadoSector(coberturaPct) {
        if (coberturaPct >= 95) return 'encendido';
        if (coberturaPct >= 70) return 'parcial';
        if (coberturaPct > 0) return 'racionado';
        return 'a oscuras';
    }

    // Fija la asignación de un sector sin exceder su demanda ni el
    // presupuesto: el exceso simplemente no cabe y se recorta.
    function fijar(estado, sectorId, valor) {
        if (estado.fase !== 'en-curso' || !sectorPorId(sectorId)) {
            return { estado, ok: false, motivo: 'sin-turno' };
        }
        const ronda = RONDAS[estado.ronda];
        const actual = estado.asignaciones[sectorId] || 0;
        const { libre } = presupuesto(estado);
        const maximo = Math.min(ronda.demandas[sectorId], actual + Math.max(libre, 0));
        const nuevo = Math.max(0, Math.min(maximo, Math.round(Number(valor) || 0)));
        const asignaciones = { ...estado.asignaciones, [sectorId]: nuevo };
        return {
            estado: { ...estado, asignaciones },
            ok: nuevo === Math.round(Number(valor) || 0),
            motivo: nuevo < (Number(valor) || 0) ? 'presupuesto' : null,
            valor: nuevo
        };
    }

    function ajustar(estado, sectorId, delta) {
        const actual = estado.asignaciones[sectorId] || 0;
        return fijar(estado, sectorId, actual + delta);
    }

    // Consecuencias humanas sobrias por sector según su cobertura.
    function consecuencia(sectorId, coberturaPct) {
        const textos = {
            hospitales: coberturaPct >= 95 ? 'Hospitales protegidos: quirófanos y urgencias con luz toda la ronda.'
                : coberturaPct >= 70 ? 'Hospitales con lo esencial: se pospone lo no urgente y se vigila cada circuito.'
                : coberturaPct > 0 ? 'Hospitales racionados: solo áreas críticas; el resto espera.'
                : 'Hospitales a oscuras: ni lo crítico tiene respaldo en este reparto.',
            agua: coberturaPct >= 95 ? 'El bombeo llena los tanques: mañana habrá agua en las casas.'
                : coberturaPct >= 70 ? 'Bombeo parcial: algunos tanques no se llenan del todo.'
                : coberturaPct > 0 ? 'Agua racionada: el bombeo alcanza para una parte de la ciudad.'
                : 'Sin bombeo esta ronda: los tanques bajan y mañana faltará agua.',
            barrios: coberturaPct >= 95 ? 'Los hogares pasan la ronda con luz: cocinar, dormir con ventilador.'
                : coberturaPct >= 70 ? 'Muchos hogares con luz, pero no todos: el apagón rota por zonas.'
                : coberturaPct > 0 ? 'Barrios racionados: la mayor parte de la ronda a oscuras, con calor.'
                : 'Barrios a oscuras toda la ronda: nadie cocina ni duerme con ventilador.',
            industria: coberturaPct >= 95 ? 'La industria trabaja la ronda completa.'
                : coberturaPct >= 70 ? 'Industria a media marcha: turnos recortados.'
                : coberturaPct > 0 ? 'Industria casi parada: se pierde producción de esta noche.'
                : 'Industria parada: la ronda no produce.',
            alumbrado: coberturaPct >= 95 ? 'Calles alumbradas toda la ronda.'
                : coberturaPct >= 70 ? 'Alumbrado parcial: avenidas sí, calles laterales no.'
                : coberturaPct > 0 ? 'Calles casi a oscuras: solo puntos esenciales.'
                : 'Calles a oscuras toda la ronda.'
        };
        return textos[sectorId] || '';
    }

    function consecuenciasRonda(ronda, asignaciones) {
        return SECTORES.map((s) => {
            const pct = ronda.demandas[s.id] > 0
                ? Math.round(100 * (asignaciones[s.id] || 0) / ronda.demandas[s.id]) : 100;
            return { sector: s.id, nombre: s.nombre, cobertura: pct, estado: estadoSector(pct), texto: consecuencia(s.id, pct) };
        });
    }

    // Acumulado de la noche: horas de apagón repartidas por sector
    // (fracción sin cubrir × horas de la ronda) y cobertura media.
    function acumulado(historial) {
        const porSector = {};
        SECTORES.forEach((s) => { porSector[s.id] = { horasApagon: 0, coberturaMedia: 0 }; });
        (historial || []).forEach((entrada) => {
            const ronda = RONDAS[entrada.ronda];
            SECTORES.forEach((s) => {
                const pct = ronda.demandas[s.id] > 0
                    ? 100 * (entrada.asignaciones[s.id] || 0) / ronda.demandas[s.id] : 100;
                porSector[s.id].horasApagon += (100 - pct) / 100 * HORAS_POR_RONDA;
                porSector[s.id].coberturaMedia += pct;
            });
        });
        const rondas = (historial || []).length;
        SECTORES.forEach((s) => {
            if (rondas) porSector[s.id].coberturaMedia = Math.round(porSector[s.id].coberturaMedia / rondas);
            porSector[s.id].horasApagon = Math.round(porSector[s.id].horasApagon * 10) / 10;
        });
        let protegido = null;
        let desprotegido = null;
        if (rondas) {
            SECTORES.forEach((s) => {
                if (!protegido || porSector[s.id].coberturaMedia > porSector[protegido].coberturaMedia) protegido = s.id;
                if (!desprotegido || porSector[s.id].coberturaMedia < porSector[desprotegido].coberturaMedia) desprotegido = s.id;
            });
        }
        return { porSector, rondas, protegido, desprotegido };
    }

    // Valoración descriptiva, nunca nota moral ni puntuación.
    function descripcionReparto(historial) {
        const { porSector, rondas } = acumulado(historial);
        if (!rondas) return 'Turno sin repartos todavía.';
        const vitales = (porSector.hospitales.coberturaMedia + porSector.agua.coberturaMedia) / 2;
        const coberturas = SECTORES.map((s) => porSector[s.id].coberturaMedia);
        const dispersion = Math.max(...coberturas) - Math.min(...coberturas);
        if (vitales >= 90) return 'Priorizaste los servicios vitales: hospitales y agua casi siempre encendidos, a costa del resto.';
        if (dispersion <= 15) return 'Reparto equitativo: todos los sectores compartieron la escasez por igual.';
        if (porSector.barrios.coberturaMedia >= Math.max(...coberturas)) {
            return 'Priorizaste los hogares: los barrios fueron lo más protegido de tu noche.';
        }
        if (porSector.industria.coberturaMedia >= Math.max(...coberturas)) {
            return 'Priorizaste la producción: la industria fue lo más protegido de tu noche.';
        }
        return 'Reparto de compromisos: protegiste unas cosas y otras esperaron, como pasa cada noche que no alcanza.';
    }

    function textoParte(estado) {
        const { porSector } = acumulado(estado.historial);
        const lineas = [
            'PARTE DE TURNO · DESPACHO NOCTURNO (18:00–06:00)',
            'Termodinámica del Silencio · Turno de despacho',
            ETIQUETA_ILUSTRATIVA,
            '',
            descripcionReparto(estado.historial),
            '',
            'Tu noche, sector a sector:'
        ];
        SECTORES.forEach((s) => {
            const datos = porSector[s.id];
            lineas.push(`- ${s.nombre}: cobertura media ${datos.coberturaMedia} % · `
                + `${formatear(datos.horasApagon)} h de apagón repartidas en la noche`);
        });
        lineas.push('', REFLEXION_CIERRE, '',
            'Investigación y data storytelling por Jenedy Juárez');
        return lineas.join('\n');
    }

    // Confirma el reparto de la ronda. Exige repartir toda la energía
    // disponible: guardarla no enciende a nadie.
    function confirmar(estado) {
        if (estado.fase !== 'en-curso') return { estado, ok: false, motivo: 'sin-turno', lineas: [] };
        const { libre } = presupuesto(estado);
        if (libre > 0) {
            return {
                estado,
                ok: false,
                motivo: 'sin-repartir',
                lineas: [`Te quedan ${libre} ${UNIDAD} sin repartir: guardadas no encienden a nadie. Asígnalas antes de confirmar.`]
            };
        }
        const ronda = RONDAS[estado.ronda];
        const consecuencias = consecuenciasRonda(ronda, estado.asignaciones);
        const historial = [...estado.historial, {
            ronda: estado.ronda,
            asignaciones: { ...estado.asignaciones }
        }];
        const esUltima = estado.ronda >= RONDAS.length - 1;
        const nuevo = esUltima
            ? {
                ...estado,
                fase: 'amanecer',
                historial,
                turnosCompletados: (estado.turnosCompletados || 0) + 1
            }
            : {
                ...estado,
                ronda: estado.ronda + 1,
                historial,
                // El reparto anterior se adapta a la nueva ronda: se recorta
                // a la nueva demanda y, si sobra presupuesto por el evento,
                // se completa con la sugerencia proporcional.
                asignaciones: adaptarReparto(estado.asignaciones, RONDAS[estado.ronda + 1])
            };
        if (esUltima) nuevo.ultimoParte = textoParte(nuevo);
        return {
            estado: nuevo,
            ok: true,
            consecuencias,
            amanecer: esUltima,
            evento: esUltima ? null : RONDAS[nuevo.ronda].evento,
            lineas: consecuencias.map((c) => `${c.nombre} (${c.cobertura} %, ${c.estado}): ${c.texto}`)
        };
    }

    function adaptarReparto(anterior, ronda) {
        const asignaciones = {};
        SECTORES.forEach((s) => {
            asignaciones[s.id] = Math.max(0, Math.min(ronda.demandas[s.id], anterior[s.id] || 0));
        });
        let total = SECTORES.reduce((suma, s) => suma + asignaciones[s.id], 0);
        // Si el evento redujo lo disponible, se recorta empezando por lo no vital.
        const ordenRecorte = [...SECTORES].sort((a, b) => Number(a.vital) - Number(b.vital));
        for (const s of ordenRecorte) {
            if (total <= ronda.disponible) break;
            const recorte = Math.min(asignaciones[s.id], total - ronda.disponible);
            asignaciones[s.id] -= recorte;
            total -= recorte;
        }
        // Si sobra (volvió una planta), se completa donde más falta hace.
        let libre = ronda.disponible - total;
        const ordenRelleno = [...SECTORES].sort((a, b) => Number(b.vital) - Number(a.vital));
        for (const s of ordenRelleno) {
            if (libre <= 0) break;
            const cabe = Math.min(libre, ronda.demandas[s.id] - asignaciones[s.id]);
            asignaciones[s.id] += cabe;
            libre -= cabe;
        }
        return asignaciones;
    }

    function serializar(estado) {
        return JSON.stringify(estado);
    }

    // Saneado: cualquier estado corrupto o incoherente vuelve a un turno
    // válido sin romper la página; se conserva lo que sea aprovechable.
    function deserializar(texto) {
        let crudo;
        try { crudo = JSON.parse(texto); } catch (e) { return estadoInicial(); }
        if (!crudo || typeof crudo !== 'object') return estadoInicial();
        const turnosCompletados = Number.isInteger(crudo.turnosCompletados) && crudo.turnosCompletados >= 0
            ? crudo.turnosCompletados : 0;
        const ultimoParte = typeof crudo.ultimoParte === 'string' && crudo.ultimoParte.length < 4000
            ? crudo.ultimoParte : null;
        const historial = Array.isArray(crudo.historial)
            ? crudo.historial.filter((entrada, i) => entrada && entrada.ronda === i && i < RONDAS.length
                && entrada.asignaciones && typeof entrada.asignaciones === 'object')
                .map((entrada) => ({
                    ronda: entrada.ronda,
                    asignaciones: sanearAsignaciones(entrada.asignaciones, RONDAS[entrada.ronda])
                }))
            : [];
        if (crudo.fase === 'amanecer' && historial.length === RONDAS.length) {
            const estado = {
                fase: 'amanecer', ronda: RONDAS.length - 1,
                asignaciones: { ...historial[historial.length - 1].asignaciones },
                historial, turnosCompletados, ultimoParte
            };
            estado.ultimoParte = ultimoParte || textoParte(estado);
            return estado;
        }
        if (crudo.fase === 'en-curso' && Number.isInteger(crudo.ronda)
            && crudo.ronda >= 0 && crudo.ronda < RONDAS.length
            && historial.length === crudo.ronda) {
            return {
                fase: 'en-curso',
                ronda: crudo.ronda,
                asignaciones: sanearAsignaciones(crudo.asignaciones, RONDAS[crudo.ronda]),
                historial, turnosCompletados, ultimoParte
            };
        }
        return { ...estadoInicial(), turnosCompletados, ultimoParte };
    }

    function sanearAsignaciones(asignaciones, ronda) {
        const limpias = {};
        SECTORES.forEach((s) => {
            const valor = asignaciones && Number(asignaciones[s.id]);
            limpias[s.id] = Number.isFinite(valor)
                ? Math.max(0, Math.min(ronda.demandas[s.id], Math.round(valor))) : 0;
        });
        let total = SECTORES.reduce((suma, s) => suma + limpias[s.id], 0);
        const ordenRecorte = [...SECTORES].sort((a, b) => Number(a.vital) - Number(b.vital));
        for (const s of ordenRecorte) {
            if (total <= ronda.disponible) break;
            const recorte = Math.min(limpias[s.id], total - ronda.disponible);
            limpias[s.id] -= recorte;
            total -= recorte;
        }
        return limpias;
    }

    return {
        CLAVE_ALMACEN,
        ETIQUETA_ILUSTRATIVA,
        UNIDAD,
        REFLEXION_CIERRE,
        SECTORES,
        RONDAS,
        HORAS_POR_RONDA,
        demandaTotal,
        estadoInicial,
        asignacionSugerida,
        iniciar,
        reiniciar,
        presupuesto,
        cobertura,
        estadoSector,
        fijar,
        ajustar,
        consecuencia,
        consecuenciasRonda,
        acumulado,
        descripcionReparto,
        textoParte,
        confirmar,
        adaptarReparto,
        serializar,
        deserializar
    };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = DespachoTerminal;
}
