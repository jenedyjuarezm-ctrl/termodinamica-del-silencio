// Tests del gráfico de la paradoja ONEI (paradoja-grafico.js):
// indexación 2020 = 100, variaciones y configuración, desde el dato real.
// Ejecutar desde la raíz: node --test tests/paradoja.test.js
const test = require('node:test');
const assert = require('node:assert/strict');

const DATOS = require('../data/datos.js');
const GraficoParadoja = require('../paradoja-grafico.js');
const paradoja = DATOS.paradojaOnei;

function cerca(actual, esperado, tolerancia = 0.05) {
    assert.ok(Math.abs(actual - esperado) <= tolerancia, `${actual} ≈ ${esperado}`);
}

test('indexación 2020 = 100 calculada desde el dato real', () => {
    const series = GraficoParadoja.preparar(paradoja);
    // Orden de lectura: lo que sube primero, después lo que cae.
    assert.deepEqual(series.map((s) => s.etiqueta), ['Potencia', 'Gen FV', 'Gen Total']);
    series.forEach((serie) => cerca(serie.indexados[0], 100, 1e-9));
    cerca(series[0].indexados[2], 118.7); // potencia instalada
    cerca(series[1].indexados[2], 92.6); // generación FV
    cerca(series[2].indexados[2], 82.5); // generación total
    // Los valores crudos quedan intactos para el tooltip.
    assert.deepEqual(series[0].valores, [221.5, 241.8, 263.0]);
    assert.deepEqual(series[2].valores, [19070.9, 17965.5, 15732.1]);
});

test('variaciones finales coinciden con los porcentajes citados en la página', () => {
    const series = GraficoParadoja.preparar(paradoja);
    cerca(series[0].variacion, paradoja.resumenPorcentual.potenciaFvPct);
    cerca(series[1].variacion, paradoja.resumenPorcentual.generacionFvPct);
    cerca(series[2].variacion, paradoja.resumenPorcentual.generacionTotalPct);
    assert.equal(GraficoParadoja.formatearVariacion(series[0].variacion), '+18,7 %');
    assert.equal(GraficoParadoja.formatearVariacion(series[1].variacion), '−7,4 %');
    assert.equal(GraficoParadoja.formatearVariacion(series[2].variacion), '−17,5 %');
});

test('anotación derivada de los datos cuenta la divergencia', () => {
    const texto = GraficoParadoja.anotacion(paradoja);
    assert.match(texto, /2020 = 100/);
    assert.match(texto, /potencia instalada llega a 118,7/);
    assert.match(texto, /generación FV baja a 92,6/);
    assert.match(texto, /total a 82,5/);
});

test('configuración: series indexadas, base 100 y tooltip con valor real', () => {
    const config = GraficoParadoja.crearConfiguracion(paradoja, false);
    assert.deepEqual(config.data.labels, ['2020', '2021', '2022']);
    assert.equal(config.data.datasets.length, 3);
    config.data.datasets.forEach((dataset) => {
        cerca(dataset.data[0], 100, 1e-9);
        assert.equal(dataset.fill, true);
        assert.equal(typeof dataset.backgroundColor, 'function');
    });
    cerca(config.data.datasets[0].data[2], 118.7);
    // Eje con aire, sin exagerar, y rejilla destacada en la base 100.
    assert.equal(config.options.scales.y.min, 75);
    assert.equal(config.options.scales.y.max, 125);
    const colorRejilla = config.options.scales.y.grid.color;
    assert.notEqual(colorRejilla({ tick: { value: 100 } }), colorRejilla({ tick: { value: 90 } }));
    // Sin leyenda de Chart.js: la leyenda vive en HTML con chips.
    assert.equal(config.options.plugins.legend.display, false);
    // Tooltip: índice y valor registrado original de cada serie.
    const etiqueta = config.options.plugins.tooltip.callbacks.label;
    assert.match(
        etiqueta({ datasetIndex: 0, dataIndex: 2, parsed: { y: config.data.datasets[0].data[2] } }),
        /Potencia FV instalada: índice 118,7 · valor registrado 263,0/
    );
    assert.match(
        etiqueta({ datasetIndex: 2, dataIndex: 2, parsed: { y: config.data.datasets[2].data[2] } }),
        /Generación total: índice 82,5 · valor registrado 15\.732,1/
    );
    assert.equal(
        config.options.plugins.tooltip.callbacks.title([{ dataIndex: 2 }]),
        '2022'
    );
    // Plugin de base 100 y etiquetas finales presente.
    assert.equal(config.plugins.length, 1);
    assert.equal(config.plugins[0].id, 'paradoja-base-100');
});
