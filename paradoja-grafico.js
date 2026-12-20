// paradoja-grafico.js — Configuración visual de la paradoja ONEI.
//
// Las tres series viven en escalas incompatibles (generación total en
// decenas de miles frente a potencia en cientos), así que en crudo dos
// líneas quedan pegadas al cero y la divergencia no se ve. Aquí se
// indexan a 2020 = 100, calculadas siempre desde DATOS.paradojaOnei:
// la historia de la sección es que la potencia instalada sube mientras
// la generación cae, y eso solo se lee comparando ritmos, no niveles.
//
// Funciones puras, sin DOM y sin dependencias, testeables con Node.
// En el navegador queda como `GraficoParadoja`; no modifica datos.
const GraficoParadoja = (() => {
    // Orden de lectura: primero lo que sube, después lo que cae.
    const PRESENTACION = [
        { etiqueta: 'Potencia', nombre: 'Potencia FV instalada', corto: 'Potencia FV', color: '#fbbf24', suave: '#fde68a', relleno: '251, 191, 36' },
        { etiqueta: 'Gen FV', nombre: 'Generación FV', corto: 'Generación FV', color: '#34d399', suave: '#6ee7b7', relleno: '52, 211, 153' },
        { etiqueta: 'Gen Total', nombre: 'Generación total', corto: 'Generación total', color: '#38bdf8', suave: '#7dd3fc', relleno: '56, 189, 248' }
    ];
    const COLOR = { texto: '#d6d3d1', textoSuave: '#a8a29e', rejilla: 'rgba(255, 255, 255, 0.07)', base: 'rgba(253, 230, 138, 0.55)' };

    function formatear(numero, decimales = 1) {
        return Number(numero).toLocaleString('es-ES', {
            minimumFractionDigits: decimales,
            maximumFractionDigits: decimales
        });
    }

    function formatearVariacion(variacion) {
        const signo = variacion > 0 ? '+' : variacion < 0 ? '−' : '';
        return `${signo}${formatear(Math.abs(variacion))} %`;
    }

    // Índice base 100 sobre el primer valor de la serie.
    function indexar(valores) {
        const base = valores && valores[0];
        if (!base) return (valores || []).map(() => 100);
        return valores.map((valor) => (valor / base) * 100);
    }

    function variacionFinal(valores) {
        if (!valores || valores.length < 2 || !valores[0]) return 0;
        return ((valores[valores.length - 1] / valores[0]) - 1) * 100;
    }

    // Series listas para pintar y para la leyenda, en orden de lectura.
    // Si una etiqueta no consta en PRESENTACION se conserva al final con
    // un color neutro: nunca se pierde una serie del dato.
    function preparar(paradoja) {
        const series = (paradoja && paradoja.series) || [];
        const conocidas = PRESENTACION
            .map((presentacion) => {
                const serie = series.find((s) => s.etiqueta === presentacion.etiqueta);
                return serie ? { ...presentacion, valores: serie.valores } : null;
            })
            .filter(Boolean);
        const resto = series
            .filter((s) => !PRESENTACION.some((p) => p.etiqueta === s.etiqueta))
            .map((s) => ({
                etiqueta: s.etiqueta, nombre: s.etiqueta, corto: s.etiqueta,
                color: '#a8a29e', suave: '#d6d3d1', relleno: '168, 162, 158',
                valores: s.valores
            }));
        return conocidas.concat(resto).map((serie) => ({
            ...serie,
            indexados: indexar(serie.valores),
            variacion: variacionFinal(serie.valores)
        }));
    }

    function anotacion(paradoja) {
        const series = preparar(paradoja);
        const anios = (paradoja && paradoja.anios) || [];
        if (!series.length || anios.length < 2) return '';
        const ultimo = (serie) => formatear(serie.indexados[serie.indexados.length - 1]);
        const potencia = series.find((s) => s.etiqueta === 'Potencia');
        const genFv = series.find((s) => s.etiqueta === 'Gen FV');
        const genTotal = series.find((s) => s.etiqueta === 'Gen Total');
        if (!potencia || !genFv || !genTotal) return '';
        return `${anios[0]} = 100 · En ${anios[anios.length - 1]} la potencia instalada llega a ${ultimo(potencia)}, `
            + `pero la generación FV baja a ${ultimo(genFv)} y la total a ${ultimo(genTotal)}: se instala más, se genera menos.`;
    }

    function gradiente(contexto, rgb, respaldo) {
        const chart = contexto && contexto.chart;
        const area = chart && chart.chartArea;
        const ctx = chart && chart.ctx;
        if (!area || !ctx || typeof ctx.createLinearGradient !== 'function') return respaldo;
        const grad = ctx.createLinearGradient(0, area.bottom, 0, area.top);
        grad.addColorStop(0, `rgba(${rgb}, 0.00)`);
        grad.addColorStop(0.6, `rgba(${rgb}, 0.08)`);
        grad.addColorStop(1, `rgba(${rgb}, 0.22)`);
        return grad;
    }

    // Línea base 100 destacada + variación final junto al último punto.
    // Solo dibuja; cualquier incompatibilidad deja el gráfico intacto.
    function pluginBaseYEtiquetas(series) {
        return {
            id: 'paradoja-base-100',
            beforeDatasetsDraw(chart) {
                try {
                    const escala = chart.scales && chart.scales.y;
                    const area = chart.chartArea;
                    if (!escala || !area) return;
                    const y = escala.getPixelForValue(100);
                    const ctx = chart.ctx;
                    ctx.save();
                    ctx.strokeStyle = COLOR.base;
                    ctx.lineWidth = 1.4;
                    ctx.setLineDash([6, 5]);
                    ctx.beginPath();
                    ctx.moveTo(area.left, y);
                    ctx.lineTo(area.right, y);
                    ctx.stroke();
                    ctx.setLineDash([]);
                    ctx.fillStyle = 'rgba(253, 230, 138, 0.9)';
                    ctx.font = "600 10px 'Space Mono', monospace";
                    ctx.textAlign = 'left';
                    ctx.fillText('2020 = 100', area.left + 4, y - 6);
                    ctx.restore();
                } catch (e) { /* la referencia es decorativa */ }
            },
            afterDatasetsDraw(chart) {
                try {
                    const ctx = chart.ctx;
                    ctx.save();
                    ctx.font = "700 11px 'Space Mono', monospace";
                    ctx.textAlign = 'left';
                    series.forEach((serie, i) => {
                        const meta = chart.getDatasetMeta(i);
                        const punto = meta && meta.data && meta.data[meta.data.length - 1];
                        if (!punto) return;
                        const { x, y } = punto.getProps(['x', 'y'], true);
                        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
                        ctx.shadowBlur = 6;
                        ctx.fillStyle = serie.suave;
                        ctx.fillText(formatearVariacion(serie.variacion), x + 9, y + 4);
                    });
                    ctx.restore();
                } catch (e) { /* las etiquetas finales son decorativas */ }
            }
        };
    }

    function crearConfiguracion(paradoja, animacion) {
        const series = preparar(paradoja);
        const anios = (paradoja && paradoja.anios) || [];
        const fuente = { family: "'Space Mono', monospace", size: 11 };
        const ultimoIndice = anios.length - 1;

        return {
            type: 'line',
            data: {
                labels: anios,
                datasets: series.map((serie) => ({
                    label: serie.nombre,
                    data: serie.indexados,
                    borderColor: serie.color,
                    backgroundColor: (ctx) => gradiente(ctx, serie.relleno, `rgba(${serie.relleno}, 0.10)`),
                    fill: true,
                    tension: 0.35,
                    borderWidth: serie.etiqueta === 'Potencia' ? 3.6 : 3,
                    borderCapStyle: 'round',
                    borderJoinStyle: 'round',
                    pointRadius: (ctx) => (ctx.dataIndex === ultimoIndice ? 5.5 : 3.4),
                    pointHoverRadius: 7,
                    pointBackgroundColor: (ctx) => (ctx.dataIndex === ultimoIndice ? '#fffbeb' : serie.color),
                    pointBorderColor: serie.color,
                    pointBorderWidth: (ctx) => (ctx.dataIndex === ultimoIndice ? 3 : 1.6)
                }))
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: animacion,
                interaction: { mode: 'index', intersect: false },
                // Aire a la derecha para la variación final de cada línea.
                layout: { padding: { top: 16, right: 54, bottom: 0, left: 0 } },
                plugins: {
                    legend: { display: false }, // la leyenda vive en HTML, con chips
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
                            title: (items) => (items.length ? String(anios[items[0].dataIndex]) : ''),
                            label: (item) => {
                                const serie = series[item.datasetIndex];
                                const real = serie.valores[item.dataIndex];
                                return ` ${serie.nombre}: índice ${formatear(item.parsed.y)} · valor registrado ${formatear(real)}`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { display: false },
                        border: { color: 'rgba(255, 255, 255, 0.14)' },
                        ticks: { color: COLOR.texto, font: { ...fuente, size: 12 }, padding: 6 }
                    },
                    y: {
                        min: 75,
                        max: 125,
                        border: { display: false },
                        grid: {
                            color: (ctx) => (ctx.tick && ctx.tick.value === 100 ? 'rgba(253, 230, 138, 0.28)' : COLOR.rejilla),
                            drawTicks: false
                        },
                        ticks: {
                            color: COLOR.textoSuave,
                            font: fuente,
                            stepSize: 10,
                            padding: 8,
                            callback: (valor) => valor
                        },
                        title: {
                            display: true,
                            text: 'Índice (2020 = 100)',
                            color: COLOR.textoSuave,
                            font: { ...fuente, size: 10 }
                        }
                    }
                }
            },
            plugins: [pluginBaseYEtiquetas(series)]
        };
    }

    return {
        PRESENTACION,
        formatear,
        formatearVariacion,
        indexar,
        variacionFinal,
        preparar,
        anotacion,
        crearConfiguracion
    };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = GraficoParadoja;
}
