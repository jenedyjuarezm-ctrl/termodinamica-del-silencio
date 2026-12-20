// calculadora.js — Calculadora de autonomía ante apagones (funciones puras).
//
// Sin dependencias y sin acceso al DOM: recibe números y devuelve números,
// para poder testearla con Node (`node --test`). En el navegador se carga
// con <script> antes que app.js y queda disponible como
// `CalculadoraAutonomia`; la guarda de module.exports solo actúa en Node.
//
// Modelo (todo supuesto es un parámetro visible y editable en la interfaz):
//   consumoWh          = Σ (vatios × cantidad) de los equipos seleccionados
//                        × horas de apagón
//   energiaAExtraerWh  = consumoWh / (1 − pérdidas/100)
//                        (la batería debe entregar más de lo que se consume:
//                        inversor, cables y la propia batería pierden energía)
//   bateriaKwh         = energiaAExtraerWh / 1000 / (descargaÚtil/100)
//                        (capacidad nominal: no se aprovecha el 100 %)
//   panelesKwp         = (energiaAExtraerWh / 1000) / horasSolPico
//                        (potencia pico que repone esa energía en un día de
//                        sol equivalente; no incluye pérdidas extra de panel
//                        más allá de las ya declaradas)
//   rango orientativo  = [valor calculado, valor × (1 + margen/100)]
//   nº de paneles      = redondeo hacia arriba de panelesKwp × 1000 /
//                        vatiosPorPanel, para cada extremo del rango.
//
// Es una estimación orientativa: no sustituye a un instalador ni es
// asesoría eléctrica. No modela picos de arranque (p. ej. el compresor del
// refrigerador), ciclos reales de cada equipo, nubosidad, orientación de
// los paneles ni el estado de la batería.
const CalculadoraAutonomia = (() => {
    function exigir(condicion, mensaje) {
        if (!condicion) throw new RangeError(mensaje);
    }
    function esNumeroFinito(x) {
        return typeof x === 'number' && Number.isFinite(x);
    }

    // Vatios simultáneos de los equipos seleccionados.
    function potenciaSeleccionadaW(equipos) {
        exigir(Array.isArray(equipos), 'La lista de equipos debe ser una lista.');
        let total = 0;
        for (const equipo of equipos) {
            if (!equipo || !equipo.seleccionado) continue;
            exigir(esNumeroFinito(equipo.watts) && equipo.watts >= 0,
                'Los vatios de cada equipo deben ser un número mayor o igual que 0.');
            exigir(esNumeroFinito(equipo.cantidad) && equipo.cantidad >= 0,
                'La cantidad de cada equipo debe ser un número mayor o igual que 0.');
            total += equipo.watts * equipo.cantidad;
        }
        return total;
    }

    function consumoWh(equipos, horasApagon) {
        exigir(esNumeroFinito(horasApagon) && horasApagon > 0 && horasApagon <= 72,
            'Las horas de apagón deben estar entre 0 y 72.');
        return potenciaSeleccionadaW(equipos) * horasApagon;
    }

    function energiaConPerdidasWh(consumo, perdidasPct) {
        exigir(esNumeroFinito(consumo) && consumo >= 0, 'El consumo no puede ser negativo.');
        exigir(esNumeroFinito(perdidasPct) && perdidasPct >= 0 && perdidasPct < 100,
            'Las pérdidas deben estar entre 0 % y menos de 100 %.');
        return consumo / (1 - perdidasPct / 100);
    }

    function capacidadBateriaKwh(energiaAExtraerWh, descargaUtilPct) {
        exigir(esNumeroFinito(energiaAExtraerWh) && energiaAExtraerWh >= 0,
            'La energía a extraer no puede ser negativa.');
        exigir(esNumeroFinito(descargaUtilPct) && descargaUtilPct > 0 && descargaUtilPct <= 100,
            'La descarga útil debe estar entre 0 % y 100 %.');
        return (energiaAExtraerWh / 1000) / (descargaUtilPct / 100);
    }

    function potenciaPanelesKwp(energiaAExtraerWh, horasSolPico) {
        exigir(esNumeroFinito(energiaAExtraerWh) && energiaAExtraerWh >= 0,
            'La energía a extraer no puede ser negativa.');
        exigir(esNumeroFinito(horasSolPico) && horasSolPico > 0 && horasSolPico <= 24,
            'Las horas de sol pico deben estar entre 0 y 24.');
        return (energiaAExtraerWh / 1000) / horasSolPico;
    }

    function numeroPaneles(panelesKwp, wattsPorPanel) {
        exigir(esNumeroFinito(panelesKwp) && panelesKwp >= 0,
            'La potencia de paneles no puede ser negativa.');
        exigir(esNumeroFinito(wattsPorPanel) && wattsPorPanel > 0,
            'Los vatios por panel deben ser mayores que 0.');
        if (panelesKwp === 0) return 0;
        return Math.ceil((panelesKwp * 1000) / wattsPorPanel);
    }

    function rangoConMargen(valor, margenPct) {
        exigir(esNumeroFinito(valor) && valor >= 0, 'El valor no puede ser negativo.');
        exigir(esNumeroFinito(margenPct) && margenPct >= 0 && margenPct <= 200,
            'El margen debe estar entre 0 % y 200 %.');
        return { minimo: valor, maximo: valor * (1 + margenPct / 100) };
    }

    // Entrada: { equipos, horasApagon, perdidasPct, descargaUtilPct,
    //            margenPct, horasSolPico, wattsPorPanel }
    function calcularAutonomia(entrada) {
        exigir(entrada && typeof entrada === 'object', 'Faltan los datos de entrada.');
        const potenciaW = potenciaSeleccionadaW(entrada.equipos);
        const consumo = consumoWh(entrada.equipos, entrada.horasApagon);
        const energiaAExtraer = energiaConPerdidasWh(consumo, entrada.perdidasPct);
        const bateria = rangoConMargen(
            capacidadBateriaKwh(energiaAExtraer, entrada.descargaUtilPct), entrada.margenPct);
        const paneles = rangoConMargen(
            potenciaPanelesKwp(energiaAExtraer, entrada.horasSolPico), entrada.margenPct);
        return {
            potenciaSeleccionadaW: potenciaW,
            consumoWh: consumo,
            energiaAExtraerWh: energiaAExtraer,
            bateriaKwh: bateria,
            panelesKwp: paneles,
            numeroPaneles: {
                minimo: numeroPaneles(paneles.minimo, entrada.wattsPorPanel),
                maximo: numeroPaneles(paneles.maximo, entrada.wattsPorPanel)
            }
        };
    }

    return {
        potenciaSeleccionadaW,
        consumoWh,
        energiaConPerdidasWh,
        capacidadBateriaKwh,
        potenciaPanelesKwp,
        numeroPaneles,
        rangoConMargen,
        calcularAutonomia
    };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = CalculadoraAutonomia;
}
