// Tests de la ruta guiada (ruta-guiada.js): definición sobre las capas
// reales de index.html, progreso, siguiente capa y persistencia saneada.
// Ejecutar desde la raíz del repo:  node --test tests/ruta.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const Ruta = require('../ruta-guiada.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('la ruta cubre las capas reales de index.html en orden', () => {
    const posiciones = Ruta.CAPAS.map((capa) => {
        const pos = html.indexOf(`id="${capa.id}"`);
        assert.notEqual(pos, -1, `la sección #${capa.id} existe en index.html`);
        return pos;
    });
    const ordenadas = [...posiciones].sort((a, b) => a - b);
    assert.deepEqual(posiciones, ordenadas, 'las capas siguen el orden de la página');
    assert.equal(new Set(Ruta.CAPAS.map((c) => c.id)).size, Ruta.CAPAS.length, 'sin ids repetidos');
    for (const capa of Ruta.CAPAS) {
        assert.ok(capa.nombre && capa.descubre && capa.tiempo, `${capa.id} tiene nombre, descubrimiento y tiempo`);
        assert.ok(capa.minutos > 0, `${capa.id} estima su tiempo`);
    }
});

test('tres caminos de entrada, historia recomendada y destinos reales', () => {
    assert.equal(Ruta.CAMINOS.length, 3);
    const recomendados = Ruta.CAMINOS.filter((c) => c.recomendado);
    assert.equal(recomendados.length, 1);
    assert.equal(recomendados[0].id, 'historia');
    for (const camino of Ruta.CAMINOS) {
        assert.ok(Ruta.capaPorId(camino.destino), `${camino.id} lleva a una capa de la ruta`);
        assert.ok(camino.tiempo && camino.descripcion);
    }
    assert.ok(Math.abs(Ruta.tiempoTotalMinutos() - 12) < 0.01, 'el total honesto ronda 12 min');
});

test('puentes en cada capa salvo la última', () => {
    Ruta.CAPAS.forEach((capa, i) => {
        if (i < Ruta.CAPAS.length - 1) {
            assert.ok(typeof capa.puente === 'string' && capa.puente.length > 20,
                `${capa.id} cierra con puente hacia ${Ruta.CAPAS[i + 1].id}`);
        } else {
            assert.equal(capa.puente, null, 'la última capa cierra el recorrido, sin puente');
        }
    });
});

test('progreso y siguiente capa', () => {
    let estado = Ruta.estadoInicial();
    assert.deepEqual(Ruta.progreso(estado),
        { visitadas: 0, total: 12, porcentaje: 0, completa: false, empezada: false });
    assert.equal(Ruta.siguiente(estado).id, 'datos');
    assert.equal(Ruta.textoProgreso(estado), '0 de 12 capas');

    // Visitar fuera de orden: el progreso cuenta y siguiente es la
    // primera pendiente, no la última vista.
    estado = Ruta.marcarVisitada(estado, 'terminal');
    estado = Ruta.marcarVisitada(estado, 'datos');
    estado = Ruta.marcarVisitada(estado, 'datos'); // repetida: no duplica
    assert.deepEqual(estado.visitadas, ['datos', 'terminal']);
    assert.equal(estado.ultima, 'datos');
    assert.equal(Ruta.progreso(estado).visitadas, 2);
    assert.equal(Ruta.siguiente(estado).id, 'paradoja');

    for (const capa of Ruta.CAPAS) estado = Ruta.marcarVisitada(estado, capa.id);
    assert.equal(Ruta.progreso(estado).completa, true);
    assert.equal(Ruta.progreso(estado).porcentaje, 100);
    assert.equal(Ruta.siguiente(estado), null);
});

test('persistencia saneada: basura, desconocidos y duplicados fuera', () => {
    assert.deepEqual(Ruta.deserializar(null), Ruta.estadoInicial());
    assert.deepEqual(Ruta.deserializar(''), Ruta.estadoInicial());
    assert.deepEqual(Ruta.deserializar('no es json'), Ruta.estadoInicial());
    assert.deepEqual(Ruta.deserializar('42'), Ruta.estadoInicial());
    assert.deepEqual(
        Ruta.deserializar(JSON.stringify({
            visitadas: ['clima', 'inventada', 'datos', 'clima', 7],
            ultima: 'inventada'
        })),
        { visitadas: ['datos', 'clima'], ultima: null });
    const estado = Ruta.marcarVisitada(Ruta.estadoInicial(), 'mapa');
    assert.deepEqual(Ruta.deserializar(Ruta.serializar(estado)), estado, 'ida y vuelta');
    assert.deepEqual(Ruta.marcarVisitada(estado, 'inventada'), estado, 'id desconocido no marca');
});
