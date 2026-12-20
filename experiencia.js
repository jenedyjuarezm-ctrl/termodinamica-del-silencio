// experiencia.js — Entrada sin fricción: bienvenida de primera visita,
// intensidad elegible (experiencia completa / modo tranquilo), índice
// flotante de secciones y respeto a prefers-reduced-motion.
//
// Sin dependencias y sin CDN: si Three.js, GSAP o Chart.js caen, esto
// sigue funcionando y app.js degrada cada capa por separado. La
// calculadora (calculadora.js + data/datos.js, locales) no depende de
// este archivo: app.js lo consulta con guardas y tiene valores por
// defecto si no está.
//
// Persistencia (localStorage, con respaldo en memoria si no está
// disponible, p. ej. navegación privada):
//   termodinamica-modo-v1        'completa' | 'tranquilo'
//   termodinamica-bienvenida-v1  'vista' cuando ya se mostró
//
// El movimiento efectivo es reducido si el modo es tranquilo O si el
// sistema pide prefers-reduced-motion: la preferencia del sistema manda
// siempre, aunque se elija la experiencia completa. El sonido, en
// cambio, solo lo apaga el modo tranquilo (y nunca arranca solo).
const TermodinamicaExperiencia = (() => {
    const CLAVE_MODO = 'termodinamica-modo-v1';
    const CLAVE_BIENVENIDA = 'termodinamica-bienvenida-v1';
    const MODO_COMPLETA = 'completa';
    const MODO_TRANQUILO = 'tranquilo';

    // --- Funciones puras (testeables en Node) ---
    function normalizarModo(valor) {
        return valor === MODO_TRANQUILO ? MODO_TRANQUILO : MODO_COMPLETA;
    }
    function debeMostrarBienvenida(valorGuardado) {
        return valorGuardado !== 'vista';
    }
    function movimientoReducidoEfectivo(modo, prefiereReducido) {
        return normalizarModo(modo) === MODO_TRANQUILO || !!prefiereReducido;
    }

    const api = {
        CLAVE_MODO, CLAVE_BIENVENIDA, MODO_COMPLETA, MODO_TRANQUILO,
        normalizarModo, debeMostrarBienvenida, movimientoReducidoEfectivo
    };

    // En Node (tests) no hay DOM: se exportan solo las funciones puras.
    if (typeof document === 'undefined' || typeof window === 'undefined') {
        return api;
    }

    // --- Almacenamiento con respaldo en memoria ---
    const memoria = {};
    const almacen = {
        leer(clave) {
            try {
                const v = window.localStorage.getItem(clave);
                return v === null || v === undefined ? (memoria[clave] ?? null) : v;
            } catch (e) { return memoria[clave] ?? null; }
        },
        guardar(clave, valor) {
            memoria[clave] = valor;
            try { window.localStorage.setItem(clave, valor); } catch (e) { /* queda en memoria */ }
        }
    };

    const consultaMovimiento = typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

    let modo = normalizarModo(almacen.leer(CLAVE_MODO));
    const suscriptores = [];

    function prefiereMovimientoReducido() {
        return !!(consultaMovimiento && consultaMovimiento.matches);
    }
    function esTranquilo() { return modo === MODO_TRANQUILO; }
    function movimientoReducido() {
        return movimientoReducidoEfectivo(modo, prefiereMovimientoReducido());
    }
    function estado() {
        return {
            modo,
            tranquilo: esTranquilo(),
            prefiereMovimientoReducido: prefiereMovimientoReducido(),
            movimientoReducido: movimientoReducido()
        };
    }

    function aplicarClases() {
        const raiz = document.documentElement;
        if (!raiz || !raiz.classList) return;
        raiz.classList.toggle('modo-tranquilo', esTranquilo());
        raiz.classList.toggle('movimiento-reducido', movimientoReducido());
        if (document.body && document.body.classList) {
            document.body.classList.toggle('modo-tranquilo', esTranquilo());
            document.body.classList.toggle('movimiento-reducido', movimientoReducido());
        }
    }

    function sincronizarControles() {
        const toggle = document.getElementById('modo-toggle');
        if (toggle) {
            toggle.setAttribute('aria-pressed', esTranquilo() ? 'true' : 'false');
            toggle.setAttribute('title', esTranquilo()
                ? 'Modo tranquilo activo: toca para volver a la experiencia completa'
                : 'Activar el modo tranquilo: menos partículas y animación, sin sonido');
            const etiqueta = document.getElementById('modo-estado');
            if (etiqueta) etiqueta.textContent = esTranquilo() ? 'sí' : 'no';
        }
        // En modo tranquilo el sonido queda desactivado de verdad.
        const musica = document.getElementById('music-toggle');
        if (musica) {
            musica.disabled = esTranquilo();
            musica.setAttribute('aria-label', esTranquilo()
                ? 'Sonido desactivado en modo tranquilo'
                : 'Activar sonido');
            musica.setAttribute('title', esTranquilo()
                ? 'Sin sonido en modo tranquilo'
                : 'Activar o pausar el sonido');
        }
    }

    function anunciar(mensaje) {
        const region = document.getElementById('experiencia-estado');
        if (region) region.textContent = mensaje;
    }

    function notificar() {
        const actual = estado();
        suscriptores.slice().forEach((fn) => {
            try { fn(actual); } catch (e) { /* un suscriptor no tumba al resto */ }
        });
    }

    function fijarModo(nuevoModo, opciones) {
        const persistir = !opciones || opciones.persistir !== false;
        modo = normalizarModo(nuevoModo);
        if (persistir) almacen.guardar(CLAVE_MODO, modo);
        aplicarClases();
        sincronizarControles();
        if (!opciones || opciones.anunciar !== false) {
            anunciar(esTranquilo()
                ? 'Modo tranquilo activado: menos partículas y animación, sin sonido.'
                : 'Experiencia completa activada.');
        }
        notificar();
        return estado();
    }

    function alCambiar(fn) {
        if (typeof fn === 'function') suscriptores.push(fn);
    }

    // --- Bienvenida de primera visita ---
    function cerrarBienvenida() {
        const bienvenida = document.getElementById('bienvenida');
        if (bienvenida) bienvenida.hidden = true;
        almacen.guardar(CLAVE_BIENVENIDA, 'vista');
    }

    function iniciarBienvenida() {
        const bienvenida = document.getElementById('bienvenida');
        if (!bienvenida) return;
        const elegir = (elegido) => () => { fijarModo(elegido); cerrarBienvenida(); };
        const btnCompleta = document.getElementById('bienvenida-completa');
        const btnTranquila = document.getElementById('bienvenida-tranquila');
        const btnCerrar = document.getElementById('bienvenida-cerrar');
        const enlaceCalc = document.getElementById('bienvenida-calculadora');
        if (btnCompleta) btnCompleta.addEventListener('click', elegir(MODO_COMPLETA));
        if (btnTranquila) btnTranquila.addEventListener('click', elegir(MODO_TRANQUILO));
        // Cerrar sin elegir conserva la intensidad actual (y el sistema
        // sigue mandando sobre el movimiento si pide reducirlo).
        if (btnCerrar) btnCerrar.addEventListener('click', cerrarBienvenida);
        if (enlaceCalc) enlaceCalc.addEventListener('click', cerrarBienvenida);
        bienvenida.addEventListener('click', (e) => {
            if (e && e.target === bienvenida) cerrarBienvenida();
        });
        document.addEventListener('keydown', (e) => {
            if (e && e.key === 'Escape' && !bienvenida.hidden) cerrarBienvenida();
        });

        if (debeMostrarBienvenida(almacen.leer(CLAVE_BIENVENIDA))) {
            bienvenida.hidden = false;
            const titulo = document.getElementById('bienvenida-titulo');
            if (titulo && typeof titulo.focus === 'function') {
                try { titulo.focus({ preventScroll: true }); } catch (e) { titulo.focus(); }
            }
        }
    }

    // --- Índice flotante: sección actual + progreso de lectura ---
    function iniciarIndice() {
        const enlaces = Array.prototype.slice.call(
            document.querySelectorAll('.indice-secciones a') || []);
        if (!enlaces.length) return;

        const marcarActiva = (id) => {
            enlaces.forEach((enlace) => {
                const destino = (enlace.getAttribute('href') || '').replace(/^#/, '');
                const activa = destino === id;
                if (enlace.classList) enlace.classList.toggle('activa', activa);
                if (activa) enlace.setAttribute('aria-current', 'true');
                else if (typeof enlace.removeAttribute === 'function') enlace.removeAttribute('aria-current');
            });
        };
        marcarActiva((enlaces[0].getAttribute('href') || '').replace(/^#/, ''));

        if (typeof window.IntersectionObserver === 'function') {
            const observador = new window.IntersectionObserver((entradas) => {
                entradas.forEach((entrada) => {
                    if (entrada.isIntersecting && entrada.target && entrada.target.id) {
                        marcarActiva(entrada.target.id);
                    }
                });
            }, { rootMargin: '-35% 0px -55% 0px', threshold: 0 });
            enlaces.forEach((enlace) => {
                const id = (enlace.getAttribute('href') || '').replace(/^#/, '');
                const seccion = id && document.getElementById(id);
                if (seccion) observador.observe(seccion);
            });
        }
        // Sin IntersectionObserver el índice sigue navegando por anclas;
        // solo falta el resaltado automático.
    }

    function iniciarProgreso() {
        const barra = document.getElementById('scroll-progress');
        if (!barra || typeof window.addEventListener !== 'function') return;
        let pendiente = false;
        const actualizar = () => {
            pendiente = false;
            try {
                const raiz = document.documentElement;
                const total = (raiz.scrollHeight || 0) - (window.innerHeight || 0);
                const avance = total > 0 ? Math.min(1, Math.max(0, (window.scrollY || 0) / total)) : 0;
                barra.style.width = (avance * 100).toFixed(1) + '%';
            } catch (e) { /* la barra es decorativa */ }
        };
        window.addEventListener('scroll', () => {
            if (pendiente) return;
            pendiente = true;
            if (typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(actualizar);
            else actualizar();
        }, { passive: true });
        actualizar();
    }

    function iniciar() {
        aplicarClases();
        sincronizarControles();
        const toggle = document.getElementById('modo-toggle');
        if (toggle) {
            toggle.addEventListener('click', () => {
                fijarModo(esTranquilo() ? MODO_COMPLETA : MODO_TRANQUILO);
            });
        }
        iniciarBienvenida();
        iniciarIndice();
        iniciarProgreso();
    }

    // Si el sistema cambia su preferencia con la página abierta, el
    // movimiento efectivo se recalcula y se avisa a las capas pesadas.
    if (consultaMovimiento) {
        const alCambiarSistema = () => { aplicarClases(); notificar(); };
        if (typeof consultaMovimiento.addEventListener === 'function') {
            consultaMovimiento.addEventListener('change', alCambiarSistema);
        } else if (typeof consultaMovimiento.addListener === 'function') {
            consultaMovimiento.addListener(alCambiarSistema);
        }
    }

    // Aplicar el modo guardado cuanto antes (antes de que app.js cree
    // partículas o arranque el typewriter en su DOMContentLoaded).
    aplicarClases();
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', iniciar);
    } else {
        iniciar();
    }

    return Object.assign(api, {
        obtenerModo: () => modo,
        esTranquilo,
        prefiereMovimientoReducido,
        movimientoReducido,
        estado,
        fijarModo,
        alCambiar,
        cerrarBienvenida
    });
})();

if (typeof window !== 'undefined') {
    window.TermodinamicaExperiencia = TermodinamicaExperiencia;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TermodinamicaExperiencia;
}
