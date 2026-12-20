// Tests de la calculadora de autonomía y de la extracción de datos.
// Ejecutar desde la raíz del repo:  node --test
// Los valores esperados están calculados a mano en cada comentario.
const test = require('node:test');
const assert = require('node:assert/strict');
const calc = require('../calculadora.js');
const DATOS = require('../data/datos.js');

const cerca = (actual, esperado) =>
    assert.ok(Math.abs(actual - esperado) < 1e-9, `${actual} !== ${esperado}`);

test('consumo: suma solo seleccionados, con cantidad, por las horas', () => {
    // (150×1 + 40×2) W = 230 W; 230 × 12 h = 2760 Wh. La TV no cuenta.
    const equipos = [
        { watts: 150, cantidad: 1, seleccionado: true },
        { watts: 40, cantidad: 2, seleccionado: true },
        { watts: 80, cantidad: 1, seleccionado: false }
    ];
    cerca(calc.potenciaSeleccionadaW(equipos), 230);
    cerca(calc.consumoWh(equipos, 12), 2760);
});

test('pérdidas: hay que extraer más de lo que se consume', () => {
    // 2760 / (1 − 0,20) = 2760 / 0,8 = 3450 Wh.
    cerca(calc.energiaConPerdidasWh(2760, 20), 3450);
    cerca(calc.energiaConPerdidasWh(2760, 0), 2760);
});

test('batería: capacidad nominal según descarga útil', () => {
    // 3450 Wh = 3,45 kWh útiles; con descarga útil del 80 %:
    // 3,45 / 0,8 = 4,3125 kWh nominales.
    cerca(calc.capacidadBateriaKwh(3450, 80), 4.3125);
});

test('paneles: kWp para reponer la energía en un día de sol pico', () => {
    // 3,45 kWh / 5 h de sol pico = 0,69 kWp.
    cerca(calc.potenciaPanelesKwp(3450, 5), 0.69);
    // 690 Wp con paneles de 550 Wp → 2 paneles (redondeo hacia arriba).
    assert.equal(calc.numeroPaneles(0.69, 550), 2);
    assert.equal(calc.numeroPaneles(0, 550), 0);
});

test('ejemplo completo con los valores por defecto de la interfaz', () => {
    // Seleccionados por defecto: 150+60+40+10+15 = 275 W.
    // Consumo 12 h: 3300 Wh. Con 20 % de pérdidas: 4125 Wh a extraer.
    // Batería (descarga útil 80 %): 5,15625 kWh; con margen 25 %: 6,4453125.
    // Paneles (4,5 h sol pico): 0,9166… kWp; con margen: 1,145833… kWp.
    // Paneles de 550 Wp: ceil(916,6/550)=2 y ceil(1145,8/550)=3.
    const r = calc.calcularAutonomia({
        equipos: DATOS.calculadora.equipos,
        horasApagon: 12,
        perdidasPct: 20,
        descargaUtilPct: 80,
        margenPct: 25,
        horasSolPico: 4.5,
        wattsPorPanel: 550
    });
    cerca(r.potenciaSeleccionadaW, 275);
    cerca(r.consumoWh, 3300);
    cerca(r.energiaAExtraerWh, 4125);
    cerca(r.bateriaKwh.minimo, 5.15625);
    cerca(r.bateriaKwh.maximo, 6.4453125);
    cerca(r.panelesKwp.minimo, 4.125 / 4.5);
    cerca(r.panelesKwp.maximo, (4.125 / 4.5) * 1.25);
    assert.deepEqual(r.numeroPaneles, { minimo: 2, maximo: 3 });
});

test('sin equipos seleccionados el resultado es cero, no un error', () => {
    const r = calc.calcularAutonomia({
        equipos: [{ watts: 150, cantidad: 1, seleccionado: false }],
        horasApagon: 12, perdidasPct: 20, descargaUtilPct: 80,
        margenPct: 25, horasSolPico: 4.5, wattsPorPanel: 550
    });
    cerca(r.consumoWh, 0);
    cerca(r.bateriaKwh.maximo, 0);
    assert.deepEqual(r.numeroPaneles, { minimo: 0, maximo: 0 });
});

test('entradas inválidas lanzan RangeError', () => {
    assert.throws(() => calc.consumoWh([], 0), RangeError);
    assert.throws(() => calc.consumoWh([{ watts: -1, cantidad: 1, seleccionado: true }], 12), RangeError);
    assert.throws(() => calc.energiaConPerdidasWh(100, 100), RangeError);
    assert.throws(() => calc.capacidadBateriaKwh(100, 0), RangeError);
    assert.throws(() => calc.potenciaPanelesKwp(100, 0), RangeError);
    assert.throws(() => calc.numeroPaneles(1, 0), RangeError);
});

test('datos extraídos: conteos y series intactas', () => {
    assert.equal(DATOS.osint.registros.length, 64);
    assert.equal(DATOS.metodologia.registrosOsint, 64);
    assert.equal(DATOS.climaNasa.meses.length, 12);
    assert.deepEqual(DATOS.paradojaOnei.anios, ['2020', '2021', '2022']);
    assert.deepEqual(DATOS.paradojaOnei.series[0].valores, [19070.9, 17965.5, 15732.1]);
    assert.deepEqual(DATOS.motivaciones.menciones.map(m => m.menciones), [32, 5, 2]);
    for (const conjunto of ['paradojaOnei', 'climaNasa', 'osint', 'motivaciones']) {
        assert.ok(DATOS[conjunto].fuente, conjunto + ' declara fuente');
        assert.ok(DATOS[conjunto].estado, conjunto + ' declara estado');
    }
});
