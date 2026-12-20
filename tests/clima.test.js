// Tests del gráfico climático (clima-grafico.js): configuración visual,
// gradientes y anotaciones calculadas desde DATOS.climaNasa, sin DOM.
// Ejecutar desde la raíz: node --test tests/clima.test.js
const test = require('node:test');
const assert = require('node:assert/strict');

const DATOS = require('../data/datos.js');
const GraficoClima = require('../clima-grafico.js');
const meses = DATOS.climaNasa.meses;

function contextoSimulado(dataIndex) {
    const paradas = [];
    return {
        dataIndex,
        paradas,
        chart: {
            chartArea: { top: 10, bottom: 210, left: 40, right: 320 },
            ctx: {
                createLinearGradient: () => ({
                    addColorStop: (posicion, color) => paradas.push([posicion, color])
                })
            }
        }
    };
}

test('extremos y anotación se calculan del dato real', () => {
    const { maxIrradiancia, maxTemperatura } = GraficoClima.extremos(meses);
    assert.equal(maxIrradiancia.nombre, 'Mayo');
    assert.equal(maxIrradiancia.irradiancia, 7.21);
    assert.equal(maxTemperatura.nombre, 'Mayo');
    assert.equal(maxTemperatura.temperatura, 29.46);
    const texto = GraficoClima.anotacion(meses);
    assert.match(texto, /Máxima irradiancia: Mayo \(7,21 kWh\/m²\/día\)/);
    assert.match(texto, /Mes más cálido: Mayo \(29,5 °C\)/);
});

test('pérdida de eficiencia conserva la regla existente', () => {
    assert.equal(GraficoClima.perdidaEficiencia(28.29), -5); // julio, captura de Jenedy
    assert.equal(GraficoClima.perdidaEficiencia(25), 0);
    assert.equal(GraficoClima.perdidaEficiencia(23.49), 0);
});

test('gradientes: barra elegida intensa, resto atenuado, línea con relleno', () => {
    const elegida = contextoSimulado(6);
    GraficoClima.colorBarra(elegida, true);
    assert.deepEqual(elegida.paradas.map((p) => p[0]), [0, 0.55, 1]);
    assert.equal(elegida.paradas[2][1], '#fde68a');

    const resto = contextoSimulado(0);
    GraficoClima.colorBarra(resto, false);
    assert.match(resto.paradas[1][1], /0\.42\)$/);

    const linea = contextoSimulado(6);
    GraficoClima.rellenoTemperatura(linea);
    assert.equal(linea.paradas[0][1], 'rgba(251, 113, 133, 0.00)');

    // Sin chartArea (primer render) devuelve color de respaldo, no rompe.
    assert.equal(GraficoClima.colorBarra({ chart: {} }, true), '#fbbf24');
    assert.equal(GraficoClima.rellenoTemperatura(null), 'rgba(251, 113, 133, 0.12)');
});

test('configuración: series intactas, selección dinámica y tooltip claro', () => {
    let seleccionado = 6;
    const config = GraficoClima.crearConfiguracion(meses, () => seleccionado, false);
    const [barras, linea] = config.data.datasets;

    assert.deepEqual(barras.data, meses.map((m) => m.irradiancia));
    assert.deepEqual(linea.data, meses.map((m) => m.temperatura));
    assert.equal(config.options.animation, false); // modo tranquilo / reducido
    assert.equal(config.data.labels.length, 12);
    assert.equal(config.options.scales.x.ticks.autoSkip, true); // en móvil, un mes de cada dos
    assert.equal(config.options.scales.x.ticks.maxTicksLimit, 6);
    assert.equal(linea.tension, 0.38);
    assert.equal(linea.fill, true);
    assert.equal(barras.borderRadius.topLeft, 7);

    // El punto y el borde siguen al mes elegido sin recrear el gráfico.
    assert.equal(linea.pointRadius({ dataIndex: 6 }), 5.5);
    assert.equal(linea.pointRadius({ dataIndex: 0 }), 2.6);
    seleccionado = 0;
    assert.equal(linea.pointRadius({ dataIndex: 0 }), 5.5);
    assert.equal(barras.borderWidth({ dataIndex: 0 }), 1.6);

    const tooltip = config.options.plugins.tooltip.callbacks;
    assert.equal(tooltip.title([{ dataIndex: 6 }]), 'Julio');
    assert.match(tooltip.label({ datasetIndex: 0, parsed: { y: 6.84 } }), /Irradiancia: 6,84 kWh\/m²\/día/);
    assert.match(tooltip.label({ datasetIndex: 1, parsed: { y: 28.29 } }), /Temperatura: 28,3 °C/);
    assert.equal(config.plugins[0].id, 'clima-brillo-mes');
});
