// Tests de la «Misión de rescate de datos» (mision-terminal.js): comandos,
// coste de batería, apagón/reintento, rangos, dossier y persistencia.
// Las evidencias se comprueban contra DATOS real, sin cifras copiadas.
// Ejecutar desde la raíz:  node --test tests/mision.test.js
const test = require('node:test');
const assert = require('node:assert/strict');

const DATOS = require('../data/datos.js');
const M = require('../mision-terminal.js');

function iniciar() {
    return M.aplicarComando(M.estadoInicial(), 'iniciar', DATOS).estado;
}
function recuperarTodos(estado) {
    let actual = estado;
    let ultimo = null;
    for (const archivo of M.ARCHIVOS) {
        ultimo = M.aplicarComando(actual, archivo.comando, DATOS);
        actual = ultimo.estado;
    }
    return { estado: actual, ultimo };
}

test('sin iniciar: los archivos esperan y help/estado son gratis', () => {
    const inicial = M.estadoInicial();
    const intento = M.aplicarComando(inicial, 'onei', DATOS);
    assert.equal(intento.tipo, 'info');
    assert.equal(intento.estado.evidencias.length, 0);
    assert.equal(intento.coste, 0);

    const ayuda = M.aplicarComando(inicial, 'help', DATOS);
    assert.equal(ayuda.coste, 0);
    assert.match(ayuda.lineas.join('\n'), /onei/);
    assert.match(ayuda.lineas.join('\n'), /trazabilidad/);

    const estado = M.aplicarComando(inicial, 'status', DATOS); // alias heredado
    assert.match(estado.lineas.join('\n'), /100 %/);
});

test('evidencias derivadas de DATOS, con su límite honesto', () => {
    let estado = iniciar();

    const onei = M.aplicarComando(estado, 'onei', DATOS);
    assert.equal(onei.evidenciaNueva, 'onei');
    assert.equal(onei.coste, M.COSTE_ARCHIVO);
    assert.equal(onei.estado.bateria, 100 - M.COSTE_ARCHIVO);
    const textoOnei = onei.lineas.join('\n');
    assert.match(textoOnei, /\+18,7 %/);
    assert.match(textoOnei, /−7,4 %/);
    assert.match(textoOnei, /no prueban su causa/);
    estado = onei.estado;

    // Releer no cuesta ni duplica.
    const relectura = M.aplicarComando(estado, 'paradoja', DATOS);
    assert.equal(relectura.tipo, 'relectura');
    assert.equal(relectura.coste, 0);
    assert.equal(relectura.estado.evidencias.length, 1);
    assert.equal(relectura.estado.bateria, estado.bateria);

    const nasa = M.aplicarComando(estado, 'nasa', DATOS);
    const textoNasa = nasa.lineas.join('\n');
    assert.match(textoNasa, /Mayo, 7,21 kWh\/m²\/día/);
    assert.match(textoNasa, /29,5 °C/);
    assert.match(textoNasa, /23\.13N/);
    estado = nasa.estado;

    const osint = M.aplicarComando(estado, 'osint', DATOS);
    assert.match(osint.lineas.join('\n'), new RegExp(DATOS.osint.registros.length + ' registros|Registros documentados en prensa: ' + DATOS.osint.registros.length));
    assert.match(osint.lineas.join('\n'), /posición en el mapa es ilustrativa/);
    estado = osint.estado;

    const voces = M.aplicarComando(estado, 'desclasificar', DATOS); // alias heredado
    assert.equal(voces.evidenciaNueva, 'voces');
    assert.match(voces.lineas.join('\n'), /supervivencia 32/);
    assert.match(voces.lineas.join('\n'), /no probabilística/);
    estado = voces.estado;

    const expediente = M.aplicarComando(estado, 'expediente', DATOS);
    assert.match(expediente.lineas.join('\n'), /4\/5/);
    assert.match(expediente.lineas.join('\n'), /✓ Paradoja ONEI/);
    assert.match(expediente.lineas.join('\n'), /pendiente \(comando: trazabilidad\)/);
});

test('clima [mes] heredado: consulta gratis que no gasta archivo', () => {
    const estado = iniciar();
    const julio = M.aplicarComando(estado, 'clima julio', DATOS);
    assert.equal(julio.tipo, 'consulta');
    assert.equal(julio.coste, 0);
    assert.equal(julio.estado.evidencias.length, 0);
    assert.match(julio.lineas.join('\n'), /6,84 kWh\/m²\/día/);
    assert.match(julio.lineas.join('\n'), /28,3 °C/);

    const invalido = M.aplicarComando(estado, 'clima marte', DATOS);
    assert.equal(invalido.tipo, 'error');
});

test('comando desconocido sugiere el más parecido', () => {
    const estado = iniciar();
    const casi = M.aplicarComando(estado, 'oney', DATOS);
    assert.equal(casi.tipo, 'desconocido');
    assert.match(casi.lineas.join('\n'), /¿Quisiste decir «onei»\?/);
    assert.equal(casi.estado.bateria, 100);

    const lejos = M.aplicarComando(estado, 'xyzabc', DATOS);
    assert.match(lejos.lineas.join('\n'), /Escribe help/);

    // Acentos y mayúsculas no estorban.
    assert.equal(M.normalizar('  LÍMITES '), 'limites');
    assert.equal(M.aplicarComando(estado, 'LÍMITES', DATOS).evidenciaNueva, 'trazabilidad');
});

test('completar la misión: veredicto, rango y dossier con límites', () => {
    const { estado, ultimo } = recuperarTodos(iniciar());
    assert.equal(ultimo.tipo, 'completada');
    assert.equal(estado.fase, 'completada');
    assert.equal(estado.bateria, 100 - 5 * M.COSTE_ARCHIVO); // 50 sin drenaje
    assert.equal(M.rango(estado.bateria, estado.reintentos), 'Guardiana de la red');
    assert.equal(estado.mejorRango, 'Guardiana de la red');
    assert.match(ultimo.lineas.join('\n'), /MISIÓN COMPLETADA/);

    const dossier = M.textoDossier(estado, DATOS);
    assert.match(dossier, /DOSSIER DE OPERADORA/);
    assert.match(dossier, /Guardiana de la red/);
    assert.match(dossier, /Batería restante: 50 %/);
    assert.match(dossier, /ejercicio de resiliencia/);
    assert.match(dossier, /Jenedy Juárez/);
    for (const archivo of M.ARCHIVOS) assert.match(dossier, new RegExp('✓ ' + archivo.titulo.replace('N=32', 'N=32')));

    // El comando dossier solo se emite al completar.
    const antes = M.aplicarComando(iniciar(), 'dossier', DATOS);
    assert.equal(antes.tipo, 'info');
    assert.equal(M.aplicarComando(estado, 'dossier', DATOS).tipo, 'dossier');
});

test('rangos según batería sobrante y reintentos', () => {
    assert.equal(M.rango(80, 0), 'Guardiana de la red');
    assert.equal(M.rango(35, 0), 'Guardiana de la red');
    assert.equal(M.rango(34, 0), 'Rescatista de datos');
    assert.equal(M.rango(15, 0), 'Rescatista de datos');
    assert.equal(M.rango(14, 0), 'Operadora de guardia');
    // Reintentar baja el techo: no se farmea el rango máximo.
    assert.equal(M.rango(90, 1), 'Rescatista de datos');
    assert.equal(M.rango(90, 2), 'Operadora de guardia');
});

test('drenaje por tiempo y modo tranquilo sin cuenta atrás', () => {
    const estado = iniciar();
    const drenado = M.drenar(estado, M.SEGUNDOS_POR_PUNTO * 10, false);
    assert.equal(drenado.estado.bateria, 90);
    assert.equal(drenado.estado.fase, 'activa');

    const tranquilo = M.drenar(estado, 3600, true);
    assert.equal(tranquilo.estado.bateria, 100);
    assert.equal(tranquilo.tipo, 'sin-cambio');

    // Sin misión activa no se drena.
    assert.equal(M.drenar(M.estadoInicial(), 3600, false).tipo, 'sin-cambio');
});

test('batería a cero: apagón elegante y reintento que conserva evidencias', () => {
    let estado = iniciar();
    estado = M.aplicarComando(estado, 'onei', DATOS).estado;
    estado = M.aplicarComando(estado, 'nasa', DATOS).estado;

    const apagon = M.drenar(estado, M.SEGUNDOS_POR_PUNTO * 100, false);
    assert.equal(apagon.tipo, 'apagon');
    assert.equal(apagon.estado.fase, 'apagada');
    assert.equal(apagon.estado.bateria, 0);
    assert.deepEqual(apagon.estado.evidencias, ['onei', 'nasa']);
    assert.match(apagon.lineas.join('\n'), /Lo aprendido no se pierde/);

    // Apagada: los archivos no se abren, pero help/estado sí responden.
    const intento = M.aplicarComando(apagon.estado, 'osint', DATOS);
    assert.equal(intento.tipo, 'info');
    assert.equal(M.aplicarComando(apagon.estado, 'help', DATOS).tipo, 'ayuda');

    const reintento = M.aplicarComando(apagon.estado, 'iniciar', DATOS);
    assert.equal(reintento.tipo, 'reintento');
    assert.equal(reintento.estado.fase, 'activa');
    assert.equal(reintento.estado.bateria, 100);
    assert.equal(reintento.estado.reintentos, 1);
    assert.deepEqual(reintento.estado.evidencias, ['onei', 'nasa']);

    // Y puede completar sin repetir lo recuperado.
    let actual = reintento.estado;
    for (const comando of ['osint', 'voces', 'trazabilidad']) {
        actual = M.aplicarComando(actual, comando, DATOS).estado;
    }
    assert.equal(actual.fase, 'completada');
    assert.equal(M.rango(actual.bateria, actual.reintentos), 'Rescatista de datos');
});

test('sin batería suficiente para un archivo: se apaga sin cobrar', () => {
    let estado = iniciar();
    estado = { ...estado, bateria: M.COSTE_ARCHIVO - 1 };
    const resultado = M.aplicarComando(estado, 'onei', DATOS);
    assert.equal(resultado.tipo, 'apagon');
    assert.equal(resultado.coste, 0);
    assert.equal(resultado.estado.evidencias.length, 0);
    assert.equal(resultado.estado.fase, 'apagada');
});

test('reiniciar conserva el mejor rango y vacía el expediente', () => {
    const { estado } = recuperarTodos(iniciar());
    const reinicio = M.aplicarComando(estado, 'reiniciar', DATOS);
    assert.equal(reinicio.estado.fase, 'sin-iniciar');
    assert.equal(reinicio.estado.bateria, 100);
    assert.equal(reinicio.estado.evidencias.length, 0);
    assert.equal(reinicio.estado.mejorRango, 'Guardiana de la red');
});

test('persistencia: ida y vuelta, y estados inválidos saneados', () => {
    let estado = iniciar();
    estado = M.aplicarComando(estado, 'osint', DATOS).estado;
    const recuperado = M.deserializar(M.serializar(estado));
    assert.deepEqual(recuperado.evidencias, ['osint']);
    assert.equal(recuperado.bateria, 90);
    assert.equal(recuperado.fase, 'activa');

    // Basura, nulo y JSON roto: estado inicial, nunca una excepción.
    assert.deepEqual(M.deserializar(null), M.estadoInicial());
    assert.deepEqual(M.deserializar('no-json{'), M.estadoInicial());
    assert.deepEqual(M.deserializar('42'), M.estadoInicial());

    // Campos corruptos se sanean uno a uno.
    const corrupto = M.deserializar(JSON.stringify({
        fase: 'volando', bateria: 9999, evidencias: ['onei', 'inventada', 'onei'],
        reintentos: -3, mejorRango: 'Almirante'
    }));
    assert.equal(corrupto.fase, 'sin-iniciar');
    assert.equal(corrupto.bateria, 100);
    assert.deepEqual(corrupto.evidencias, ['onei']);
    assert.equal(corrupto.reintentos, 0);
    assert.equal(corrupto.mejorRango, null);

    // Incoherencias: completada sin evidencias y activa sin batería.
    const falsaCompletada = M.deserializar(JSON.stringify({
        fase: 'completada', bateria: 50, evidencias: ['onei'], reintentos: 0, mejorRango: null
    }));
    assert.equal(falsaCompletada.fase, 'activa');
    const sinBateria = M.deserializar(JSON.stringify({
        fase: 'activa', bateria: 0, evidencias: [], reintentos: 0, mejorRango: null
    }));
    assert.equal(sinBateria.fase, 'apagada');
});
