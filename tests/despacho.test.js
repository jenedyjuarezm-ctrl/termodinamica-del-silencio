// Tests del «Turno de despacho» (despacho-terminal.js): presupuesto,
// eventos, consecuencias, acumulado, parte final y persistencia.
// Ejecutar desde la raíz del repo:  node --test tests/despacho.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../despacho-terminal.js');

function jugarTurno(ajustesPorRonda) {
    let estado = D.iniciar(D.estadoInicial());
    const resultados = [];
    for (let ronda = 0; ronda < D.RONDAS.length; ronda += 1) {
        (ajustesPorRonda && ajustesPorRonda[ronda] || []).forEach(([sector, valor]) => {
            estado = D.fijar(estado, sector, valor).estado;
        });
        // Completar el reparto si quedó libre tras los ajustes.
        let libre = D.presupuesto(estado).libre;
        for (const sector of D.SECTORES) {
            if (libre <= 0) break;
            const antes = estado.asignaciones[sector.id];
            estado = D.ajustar(estado, sector.id, libre).estado;
            libre -= estado.asignaciones[sector.id] - antes;
        }
        const resultado = D.confirmar(estado);
        assert.equal(resultado.ok, true, 'ronda ' + ronda + ' confirmable');
        resultados.push(resultado);
        estado = resultado.estado;
    }
    return { estado, resultados };
}

test('escenario: 4 tramos y en todos falta energía (dilema estructural)', () => {
    assert.equal(D.RONDAS.length, 4);
    assert.deepEqual(D.RONDAS.map((r) => r.tramo), ['18:00–21:00', '21:00–00:00', '00:00–03:00', '03:00–06:00']);
    D.RONDAS.forEach((ronda) => {
        assert.ok(ronda.disponible < D.demandaTotal(ronda), ronda.tramo + ' insuficiente');
        D.SECTORES.forEach((s) => assert.ok(ronda.demandas[s.id] > 0));
    });
});

test('presupuesto: no se puede exceder ni la demanda ni lo disponible', () => {
    let estado = D.iniciar(D.estadoInicial());
    const pres = D.presupuesto(estado);
    assert.equal(pres.libre, 0, 'la sugerencia reparte todo lo disponible');
    assert.equal(pres.asignado, pres.disponible);
    // Pedir más de lo que cabe se recorta y avisa del motivo.
    const exceso = D.ajustar(estado, 'barrios', 50);
    assert.equal(exceso.ok, false);
    assert.equal(exceso.motivo, 'presupuesto');
    assert.equal(D.presupuesto(exceso.estado).asignado, pres.disponible);
    // Quitar a un sector libera para dar a otro, sin pasar su demanda.
    estado = D.ajustar(estado, 'industria', -10).estado;
    assert.equal(D.presupuesto(estado).libre, 10);
    const dado = D.fijar(estado, 'barrios', 999);
    assert.ok(dado.estado.asignaciones.barrios <= D.RONDAS[0].demandas.barrios);
    assert.ok(D.presupuesto(dado.estado).asignado <= D.RONDAS[0].disponible);
    // Sin turno iniciado no se reparte.
    assert.equal(D.ajustar(D.estadoInicial(), 'barrios', 2).ok, false);
});

test('confirmar exige repartir toda la energía disponible', () => {
    let estado = D.iniciar(D.estadoInicial());
    estado = D.ajustar(estado, 'barrios', -6).estado;
    const resultado = D.confirmar(estado);
    assert.equal(resultado.ok, false);
    assert.equal(resultado.motivo, 'sin-repartir');
    assert.match(resultado.lineas.join(' '), /sin repartir/);
    assert.equal(resultado.estado.ronda, 0, 'no avanza de ronda');
});

test('eventos: la planta que sale reduce lo disponible y el calor sube la demanda', () => {
    const { resultados } = jugarTurno();
    assert.match(resultados[0].evento, /planta sale de servicio/);
    assert.ok(D.RONDAS[1].disponible < D.RONDAS[0].disponible);
    assert.ok(D.RONDAS[1].demandas.barrios > D.RONDAS[0].demandas.barrios);
    assert.match(resultados[2].evento, /vuelve parcialmente/);
    assert.ok(D.RONDAS[3].disponible > D.RONDAS[2].disponible);
    // El reparto adaptado nunca excede la nueva disponibilidad.
    let estado = D.iniciar(D.estadoInicial());
    for (let ronda = 0; ronda < 3; ronda += 1) {
        estado = D.confirmar(estado).estado;
        const pres = D.presupuesto(estado);
        assert.equal(pres.libre, 0, 'adaptado y completo en ronda ' + estado.ronda);
    }
});

test('consecuencias sobrias según cobertura, sin nota moral', () => {
    assert.match(D.consecuencia('hospitales', 100), /protegidos/);
    assert.match(D.consecuencia('barrios', 0), /a oscuras toda la ronda/);
    assert.match(D.consecuencia('agua', 50), /racionada/);
    assert.equal(D.estadoSector(100), 'encendido');
    assert.equal(D.estadoSector(80), 'parcial');
    assert.equal(D.estadoSector(30), 'racionado');
    assert.equal(D.estadoSector(0), 'a oscuras');
    const { resultados } = jugarTurno();
    resultados.forEach((r) => assert.equal(r.consecuencias.length, D.SECTORES.length));
});

test('acumulado: horas de apagón y cobertura media correctas', () => {
    // Reparto extremo: todo a hospitales+agua en la primera ronda no cabe
    // (32 de 78), así que se verifica con historial construido a mano.
    const historial = [{
        ronda: 0,
        asignaciones: { hospitales: 18, agua: 14, barrios: 21, industria: 20, alumbrado: 5 }
    }];
    const acum = D.acumulado(historial);
    assert.equal(acum.porSector.hospitales.coberturaMedia, 100);
    assert.equal(acum.porSector.hospitales.horasApagon, 0);
    assert.equal(acum.porSector.barrios.coberturaMedia, 50);
    assert.equal(acum.porSector.barrios.horasApagon, 1.5);
    assert.equal(acum.protegido, 'hospitales');
    assert.equal(acum.desprotegido, 'barrios');
});

test('parte final: descripción descriptiva, reflexión y etiqueta ilustrativa', () => {
    const { estado, resultados } = jugarTurno();
    assert.equal(estado.fase, 'amanecer');
    assert.equal(estado.turnosCompletados, 1);
    assert.equal(resultados[3].amanecer, true);
    const parte = D.textoParte(estado);
    assert.match(parte, /PARTE DE TURNO/);
    assert.ok(parte.includes(D.ETIQUETA_ILUSTRATIVA));
    assert.ok(parte.includes(D.REFLEXION_CIERRE));
    assert.match(parte, /h de apagón repartidas/);
    assert.equal(estado.ultimoParte, parte);
    // Descripción según el reparto: la sugerencia protege vitales.
    assert.match(D.descripcionReparto(estado.historial), /servicios vitales/);
    // Sin puntuación de ganar/perder en los textos clave.
    assert.doesNotMatch(parte, /ganaste|perdiste|puntos|nota:/i);
});

test('etiqueta ilustrativa presente en HTML y en los textos del módulo', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    assert.ok(html.includes('Escenario ilustrativo: no son datos de despacho reales'));
    assert.ok(html.includes('unidades de energía (ilustrativas)'));
    assert.ok(D.ETIQUETA_ILUSTRATIVA.includes('no son datos de despacho reales'));
    assert.ok(D.UNIDAD.includes('ilustrativas'));
});

test('reinicio conserva turnos completados y último parte', () => {
    const { estado } = jugarTurno();
    const reiniciado = D.reiniciar(estado);
    assert.equal(reiniciado.fase, 'sin-iniciar');
    assert.equal(reiniciado.historial.length, 0);
    assert.equal(reiniciado.turnosCompletados, 1);
    assert.equal(reiniciado.ultimoParte, estado.ultimoParte);
    const otro = D.iniciar(reiniciado);
    assert.equal(otro.fase, 'en-curso');
    assert.equal(otro.ronda, 0);
});

test('persistencia: ida y vuelta, y estados inválidos saneados', () => {
    const { estado } = jugarTurno();
    const recuperado = D.deserializar(D.serializar(estado));
    assert.equal(recuperado.fase, 'amanecer');
    assert.equal(recuperado.turnosCompletados, 1);
    assert.equal(recuperado.ultimoParte, estado.ultimoParte);

    let enCurso = D.iniciar(D.estadoInicial());
    enCurso = D.confirmar(enCurso).estado;
    const reanudado = D.deserializar(D.serializar(enCurso));
    assert.equal(reanudado.fase, 'en-curso');
    assert.equal(reanudado.ronda, 1);
    assert.equal(reanudado.historial.length, 1);

    assert.equal(D.deserializar('basura').fase, 'sin-iniciar');
    assert.equal(D.deserializar(null).fase, 'sin-iniciar');
    assert.equal(D.deserializar('{"fase":"en-curso","ronda":99}').fase, 'sin-iniciar');
    // Asignaciones imposibles se recortan al presupuesto de la ronda.
    const imposible = D.deserializar(JSON.stringify({
        fase: 'en-curso', ronda: 0, historial: [],
        asignaciones: { hospitales: 999, agua: 999, barrios: 999, industria: 999, alumbrado: 999 },
        turnosCompletados: 2, ultimoParte: 'parte anterior'
    }));
    assert.equal(imposible.fase, 'en-curso');
    assert.ok(D.presupuesto(imposible).asignado <= D.RONDAS[0].disponible);
    assert.equal(imposible.turnosCompletados, 2);
    assert.equal(imposible.ultimoParte, 'parte anterior');
});
