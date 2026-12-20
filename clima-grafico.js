// clima-grafico.js — Configuración visual del gráfico climático NASA.
//
// Funciones puras, sin DOM y sin dependencias: reciben los meses de
// DATOS.climaNasa y devuelven la configuración de Chart.js. Así la
// lógica de gradientes, selección y anotaciones se puede testear con
// Node. En el navegador queda como `GraficoClima`; no modifica datos.
const GraficoClima = (() => {
    const COLOR = {
        solClaro: '#fde68a',
        sol: '#fbbf24',
        ambar: '#f59e0b',
        naranja: '#ea580c',
        coral: '#fb7185',
        coralSuave: '#fda4af',
        texto: '#d6d3d1',
        textoSuave: '#a8a29e',
        rejilla: 'rgba(255, 255, 255, 0.07)'
    };

    function formatear(numero, decimales = 1) {
        return Number(numero).toFixed(decimales).replace('.', ',');
    }

    // Misma regla que ya usaba la página: por encima de 25 °C se estima
    // una pérdida orientativa de eficiencia de 1,5 % por grado.
    function perdidaEficiencia(temperatura) {
        return temperatura > 25 ? -Math.round((temperatura - 25) * 1.5) : 0;
    }

    function extremos(meses) {
        let maxIrradiancia = null;
        let maxTemperatura = null;
        (meses || []).forEach((mes) => {
            if (!maxIrradiancia || mes.irradiancia > maxIrradiancia.irradiancia) maxIrradiancia = mes;
            if (!maxTemperatura || mes.temperatura > maxTemperatura.temperatura) maxTemperatura = mes;
        });
        return { maxIrradiancia, maxTemperatura };
    }

    function anotacion(meses) {
        const { maxIrradiancia, maxTemperatura } = extremos(meses);
        if (!maxIrradiancia || !maxTemperatura) return '';
        return `☀ Máxima irradiancia: ${maxIrradiancia.nombre} (${formatear(maxIrradiancia.irradiancia, 2)} kWh/m²/día) · `
            + `🌡 Mes más cálido: ${maxTemperatura.nombre} (${formatear(maxTemperatura.temperatura)} °C)`;
    }

    function gradiente(contexto, paradas, respaldo) {
        const chart = contexto && contexto.chart;
        const area = chart && chart.chartArea;
        const ctx = chart && chart.ctx;
        if (!area || !ctx || typeof ctx.createLinearGradient !== 'function') return respaldo;
        const grad = ctx.createLinearGradient(0, area.bottom, 0, area.top);
        paradas.forEach(([posicion, color]) => grad.addColorStop(posicion, color));
        return grad;
    }

    // Barra solar: el mes elegido brilla (amarillo claro → naranja);
    // el resto queda en ámbar translúcido para que la selección se lea
    // de un vistazo sin perder la forma del año.
    function colorBarra(contexto, seleccionado) {
        if (seleccionado) {
            return gradiente(contexto, [
                [0, 'rgba(234, 88, 12, 0.95)'],
                [0.55, COLOR.ambar],
                [1, COLOR.solClaro]
            ], COLOR.sol);
        }
        return gradiente(contexto, [
            [0, 'rgba(234, 88, 12, 0.14)'],
            [1, 'rgba(251, 191, 36, 0.42)']
        ], 'rgba(245, 158, 11, 0.30)');
    }

    function rellenoTemperatura(contexto) {
        return gradiente(contexto, [
            [0, 'rgba(251, 113, 133, 0.00)'],
            [0.65, 'rgba(251, 113, 133, 0.10)'],
            [1, 'rgba(251, 113, 133, 0.30)']
        ], 'rgba(251, 113, 133, 0.12)');
    }

    // Halo suave detrás de la barra elegida. Solo dibuja; si algo no
    // encaja (versión de Chart.js, canvas simulado) no rompe el gráfico.
    function pluginBrillo(obtenerSeleccionado) {
        return {
            id: 'clima-brillo-mes',
            beforeDatasetsDraw(chart) {
                try {
                    const meta = chart.getDatasetMeta(0);
                    const barra = meta && meta.data && meta.data[obtenerSeleccionado()];
                    if (!barra) return;
                    const { x, y, base, width } = barra.getProps(['x', 'y', 'base', 'width'], true);
                    const ctx = chart.ctx;
                    ctx.save();
                    ctx.shadowColor = 'rgba(251, 191, 36, 0.85)';
                    ctx.shadowBlur = 22;
                    ctx.fillStyle = 'rgba(251, 191, 36, 0.28)';
                    const ancho = Math.max(width || 10, 10);
                    ctx.beginPath();
                    if (typeof ctx.roundRect === 'function') {
                        ctx.roundRect(x - ancho / 2, y, ancho, Math.max(base - y, 0), 7);
                    } else {
                        ctx.rect(x - ancho / 2, y, ancho, Math.max(base - y, 0));
                    }
                    ctx.fill();
                    ctx.restore();
                } catch (e) { /* el brillo es decorativo */ }
            }
        };
    }

    function crearConfiguracion(meses, obtenerSeleccionado, animacion) {
        const etiquetas = meses.map((m) => m.nombreCorto);
        const irradiancia = meses.map((m) => m.irradiancia);
        const temperatura = meses.map((m) => m.temperatura);
        const fuente = { family: "'Space Mono', monospace", size: 11 };

        return {
            type: 'bar',
            data: {
                labels: etiquetas,
                datasets: [
                    {
                        type: 'bar',
                        label: 'Irradiancia (kWh/m²/día)',
                        data: irradiancia,
                        yAxisID: 'y',
                        order: 2,
                        borderRadius: { topLeft: 7, topRight: 7, bottomLeft: 2, bottomRight: 2 },
                        borderSkipped: false,
                        maxBarThickness: 34,
                        categoryPercentage: 0.82,
                        barPercentage: 0.92,
                        backgroundColor: (ctx) => colorBarra(ctx, ctx.dataIndex === obtenerSeleccionado()),
                        hoverBackgroundColor: (ctx) => colorBarra(ctx, true),
                        borderColor: (ctx) => (ctx.dataIndex === obtenerSeleccionado() ? '#fff7cc' : 'rgba(251, 191, 36, 0.18)'),
                        borderWidth: (ctx) => (ctx.dataIndex === obtenerSeleccionado() ? 1.6 : 1)
                    },
                    {
                        type: 'line',
                        label: 'Temperatura (°C)',
                        data: temperatura,
                        yAxisID: 'y1',
                        order: 1,
                        tension: 0.38,
                        fill: true,
                        backgroundColor: (ctx) => rellenoTemperatura(ctx),
                        borderColor: COLOR.coral,
                        borderWidth: 3,
                        borderCapStyle: 'round',
                        borderJoinStyle: 'round',
                        pointRadius: (ctx) => (ctx.dataIndex === obtenerSeleccionado() ? 5.5 : 2.6),
                        pointHoverRadius: 6.5,
                        pointBackgroundColor: (ctx) => (ctx.dataIndex === obtenerSeleccionado() ? '#fff1f2' : COLOR.coral),
                        pointBorderColor: (ctx) => (ctx.dataIndex === obtenerSeleccionado() ? COLOR.coral : 'rgba(5, 5, 8, 0.85)'),
                        pointBorderWidth: (ctx) => (ctx.dataIndex === obtenerSeleccionado() ? 3 : 1.4)
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: animacion,
                interaction: { mode: 'index', intersect: false },
                layout: { padding: { top: 10, right: 4, bottom: 0, left: 0 } },
                plugins: {
                    legend: { display: false }, // la leyenda vive en HTML, más legible
                    tooltip: {
                        backgroundColor: 'rgba(10, 10, 15, 0.94)',
                        borderColor: 'rgba(251, 191, 36, 0.55)',
                        borderWidth: 1,
                        titleColor: '#fff7cc',
                        bodyColor: '#f5f5f4',
                        titleFont: { family: "'Space Mono', monospace", size: 13, weight: 'bold' },
                        bodyFont: { family: "'Space Mono', monospace", size: 12 },
                        padding: 12,
                        cornerRadius: 10,
                        displayColors: true,
                        boxWidth: 10,
                        boxHeight: 10,
                        usePointStyle: true,
                        callbacks: {
                            title: (items) => (items.length ? meses[items[0].dataIndex].nombre : ''),
                            label: (item) => (item.datasetIndex === 0
                                ? ` ☀ Irradiancia: ${formatear(item.parsed.y, 2)} kWh/m²/día`
                                : ` 🌡 Temperatura: ${formatear(item.parsed.y)} °C`)
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { display: false },
                        border: { color: 'rgba(255, 255, 255, 0.14)' },
                        ticks: {
                            color: COLOR.texto,
                            font: fuente,
                            autoSkip: true,
                            maxTicksLimit: 6,
                            maxRotation: 0,
                            minRotation: 0,
                            padding: 6
                        }
                    },
                    y: {
                        min: 0,
                        suggestedMax: 8,
                        border: { display: false },
                        grid: { color: COLOR.rejilla, drawTicks: false },
                        ticks: {
                            color: '#fcd34d',
                            font: fuente,
                            stepSize: 2,
                            padding: 8,
                            callback: (valor) => valor
                        }
                    },
                    y1: {
                        position: 'right',
                        suggestedMin: 15,
                        suggestedMax: 32,
                        border: { display: false },
                        grid: { drawOnChartArea: false, drawTicks: false },
                        ticks: {
                            color: COLOR.coralSuave,
                            font: fuente,
                            stepSize: 5,
                            padding: 8,
                            callback: (valor) => `${valor}°`
                        }
                    }
                }
            },
            plugins: [pluginBrillo(obtenerSeleccionado)]
        };
    }

    return {
        COLOR,
        formatear,
        perdidaEficiencia,
        extremos,
        anotacion,
        colorBarra,
        rellenoTemperatura,
        crearConfiguracion
    };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = GraficoClima;
}
