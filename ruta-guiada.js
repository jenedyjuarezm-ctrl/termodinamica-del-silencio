// ruta-guiada.js — Ruta guiada que cose la experiencia completa.
//
// El sitio creció (historia, gráficas, mapa, calculadora, terminal con
// dos modos) y quien entra puede no saber por dónde empezar. Este
// módulo define el recorrido sobre las capas que ya existen, sin
// añadir datos ni quitar nada: tres caminos de entrada según intención
// y tiempo, el mapa de capas en orden con su progreso, y una frase
// puente al final de cada capa que conecta con la siguiente.
//
// Funciones puras, sin DOM y sin dependencias, testeables con Node.
// En el navegador queda como `RutaGuiada`; app.js solo cablea el DOM
// (hero, mapa, puentes, IntersectionObserver y localStorage).
const RutaGuiada = (() => {
    const CLAVE_ALMACEN = 'termodinamica-ruta-v1';

    // Las capas reales de index.html, en su orden. `id` es el ancla de
    // la sección; `puente` es la frase que cierra la capa y lleva a la
    // siguiente (null en la última, que cierra el recorrido). Los
    // tiempos son estimaciones honestas de lectura/interacción.
    const CAPAS = [
        {
            id: 'datos', capa: 'Capa 2', nombre: 'El colapso',
            descubre: 'Por qué Cuba pasa horas sin electricidad: la generación total en caída.',
            minutos: 0.5, tiempo: '30 s',
            puente: 'La generación cae… pero ¿qué pasa con lo que se instala? Mira la paradoja.'
        },
        {
            id: 'paradoja', capa: 'Capa 3', nombre: 'La paradoja de la eficiencia',
            descubre: 'Se instala más potencia solar y se genera menos: la divergencia de la ONEI.',
            minutos: 1, tiempo: '1 min',
            puente: 'Ya viste que se instala más y se genera menos. Ahora mira el sol que lo hace posible.'
        },
        {
            id: 'clima', capa: 'Capa 4', nombre: 'Sol de sobra, calor letal',
            descubre: 'El sol mes a mes según la NASA y cómo el calor castiga los paneles.',
            minutos: 1, tiempo: '1 min',
            puente: 'Sol hay de sobra. ¿Dónde está la resistencia que lo aprovecha? Toca los nodos del mapa.'
        },
        {
            id: 'mapa', capa: 'Capa 5', nombre: 'El holograma de la resistencia',
            descubre: '64 registros de generación reunidos en prensa cuando las instituciones no respondieron.',
            minutos: 1, tiempo: '1 min',
            puente: 'Esos son los registros. Ahora escucha a las personas detrás del dato.'
        },
        {
            id: 'testimonios-section', capa: 'Capa 6', nombre: 'Las voces detrás del dato',
            descubre: 'Lo que contaron las 32 personas encuestadas sobre vivir con apagones.',
            minutos: 0.5, tiempo: '30 s',
            puente: 'La supervivencia manda. ¿Cuánto invierte cada sector para aguantar?'
        },
        {
            id: 'inversion', capa: 'Capa 6.5', nombre: 'Inversión por sector',
            descubre: 'Residencias, locales y solineras: quién pone cuántos paneles.',
            minutos: 0.5, tiempo: '30 s',
            puente: 'Ya viste los tamaños. Ahora el porqué de cada inversión.'
        },
        {
            id: 'motivacion', capa: 'Capa 6.6', nombre: 'La verdadera motivación',
            descubre: 'Supervivencia, ahorro o ambiente: qué mueve de verdad a quien invierte.',
            minutos: 0.5, tiempo: '30 s',
            puente: '¿Y cómo se reunió todo esto? El detrás de escena, en cuatro fases.'
        },
        {
            id: 'engineering-section', capa: 'Capa 7', nombre: 'La ingeniería del silencio',
            descubre: 'Encuestas, OSINT, satélites y código: el proceso que sostiene los datos.',
            minutos: 0.5, tiempo: '30 s',
            puente: 'Ya sabes cómo se hizo. Ahora diseña tu propio sistema.'
        },
        {
            id: 'simulador', capa: 'Capa 8', nombre: 'Diseña tu propio sistema',
            descubre: 'Paneles y batería a ojo: ¿alcanza para pasar la noche?',
            minutos: 1, tiempo: '1 min',
            puente: 'Ese fue el ajuste rápido. Ahora con tus equipos reales, en la calculadora.'
        },
        {
            id: 'calculadora-section', capa: 'Capa 8.5', nombre: 'Calculadora de autonomía',
            descubre: 'Cuánta batería necesitas para tu apagón, con supuestos visibles y editables.',
            minutos: 2, tiempo: '2 min',
            puente: 'Ya dimensionaste tu autonomía. Ahora a jugar: rescata los datos o reparte la energía de una noche.'
        },
        {
            id: 'terminal', capa: 'Capa 9', nombre: 'La terminal',
            descubre: 'Dos juegos: la misión de rescate de datos y el turno de despacho.',
            minutos: 3, tiempo: '3–5 min',
            puente: 'Jugaste con los datos. Cierra el recorrido auditando de dónde salen.'
        },
        {
            id: 'boveda', capa: 'Capa 10', nombre: 'Bóveda de datos',
            descubre: 'Fuentes, métodos y limitaciones: qué se puede afirmar y qué no.',
            minutos: 0.5, tiempo: '30 s',
            puente: null
        }
    ];

    // Tres entradas según intención y tiempo. La historia es la
    // recomendada; nadie queda bloqueado: el scroll libre sigue ahí.
    const CAMINOS = [
        {
            id: 'historia', nombre: 'La historia completa', destino: 'datos',
            tiempo: '~12 min, a tu ritmo',
            descripcion: 'El recorrido capa a capa, con tu progreso guardado para parar y continuar.',
            recomendado: true
        },
        {
            id: 'calculadora', nombre: 'Solo quiero la calculadora', destino: 'calculadora-section',
            tiempo: '~2 min',
            descripcion: 'Directo a lo útil: cuánta batería necesitas para el apagón.',
            recomendado: false
        },
        {
            id: 'jugar', nombre: 'Quiero jugar', destino: 'terminal',
            tiempo: '~5 min',
            descripcion: 'La terminal: rescata los datos o reparte la energía de una noche.',
            recomendado: false
        }
    ];

    const IDS = CAPAS.map((c) => c.id);

    function capaPorId(id) {
        return CAPAS.find((c) => c.id === id) || null;
    }
    function indiceDe(id) {
        return IDS.indexOf(id);
    }
    function tiempoTotalMinutos() {
        return CAPAS.reduce((suma, c) => suma + c.minutos, 0);
    }

    // --- Estado: capas visitadas + última capa vista ---
    function estadoInicial() {
        return { visitadas: [], ultima: null };
    }

    // Sanea cualquier cosa guardada: ids desconocidos fuera, sin
    // duplicados y en el orden de la ruta.
    function normalizar(estado) {
        const limpio = estadoInicial();
        if (!estado || typeof estado !== 'object') return limpio;
        const vistas = Array.isArray(estado.visitadas) ? estado.visitadas : [];
        limpio.visitadas = IDS.filter((id) => vistas.includes(id));
        limpio.ultima = IDS.includes(estado.ultima) ? estado.ultima : null;
        return limpio;
    }

    function marcarVisitada(estado, id) {
        const actual = normalizar(estado);
        if (!IDS.includes(id)) return actual;
        if (!actual.visitadas.includes(id)) {
            actual.visitadas = IDS.filter((c) => c === id || actual.visitadas.includes(c));
        }
        actual.ultima = id;
        return actual;
    }

    function progreso(estado) {
        const actual = normalizar(estado);
        const visitadas = actual.visitadas.length;
        const total = CAPAS.length;
        return {
            visitadas,
            total,
            porcentaje: total ? Math.round((visitadas / total) * 100) : 0,
            completa: visitadas === total,
            empezada: visitadas > 0
        };
    }

    // Primera capa aún no visitada (para «Continuar donde ibas»);
    // null si el recorrido está completo.
    function siguiente(estado) {
        const actual = normalizar(estado);
        return CAPAS.find((c) => !actual.visitadas.includes(c.id)) || null;
    }

    function textoProgreso(estado) {
        const p = progreso(estado);
        return `${p.visitadas} de ${p.total} capas`;
    }

    function serializar(estado) {
        return JSON.stringify(normalizar(estado));
    }
    function deserializar(texto) {
        if (typeof texto !== 'string' || !texto) return estadoInicial();
        try { return normalizar(JSON.parse(texto)); }
        catch (e) { return estadoInicial(); }
    }

    return {
        CLAVE_ALMACEN,
        CAPAS,
        CAMINOS,
        capaPorId,
        indiceDe,
        tiempoTotalMinutos,
        estadoInicial,
        normalizar,
        marcarVisitada,
        progreso,
        siguiente,
        textoProgreso,
        serializar,
        deserializar
    };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = RutaGuiada;
}
