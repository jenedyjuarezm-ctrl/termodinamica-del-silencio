// mision-terminal.js — «Misión de rescate de datos» de la terminal OSINT.
//
// La terminal deja de ser un callejón de comandos sueltos: la operadora
// debe recuperar 5 archivos de evidencia antes de que la batería de la
// misión se agote. Cada evidencia se construye desde DATOS (data/datos.js)
// en el momento de recuperarla: ninguna cifra vive escrita a mano aquí,
// y cada hallazgo viaja con su límite honesto, como en el resto del sitio.
//
// Funciones puras, sin DOM y sin dependencias, testeables con Node.
// En el navegador queda como `MisionTerminal`; app.js solo cablea el DOM
// (botones, chips, temporizador, localStorage y dossier PNG).
const MisionTerminal = (() => {
    const BATERIA_INICIAL = 100;
    const COSTE_ARCHIVO = 10;          // puntos de batería por archivo nuevo
    const SEGUNDOS_POR_PUNTO = 5;      // drenaje en experiencia completa
    const CLAVE_ALMACEN = 'termodinamica-mision-v1';
    const FRASE_CIERRE = 'La ciencia de datos en Cuba es, ante todo, un ejercicio de resiliencia.';

    // Rangos de peor a mejor; el índice sirve para comparar «mejor rango».
    const RANGOS = ['Operadora de guardia', 'Rescatista de datos', 'Guardiana de la red'];

    function formatear(numero, decimales = 1) {
        return Number(numero).toFixed(decimales).replace('.', ',');
    }
    function formatearPct(numero) {
        const signo = numero > 0 ? '+' : numero < 0 ? '−' : '';
        return `${signo}${formatear(Math.abs(numero))} %`;
    }

    // --- Evidencias: se derivan de DATOS, nunca de cifras copiadas ---

    function evidenciaOnei(datos) {
        const rp = datos.paradojaOnei.resumenPorcentual;
        const anios = datos.paradojaOnei.anios;
        const resumen = `Potencia FV ${formatearPct(rp.potenciaFvPct)} pero generación FV ${formatearPct(rp.generacionFvPct)} (${anios[0]}–${anios[anios.length - 1]}).`;
        return {
            resumen,
            lineas: [
                '[ ARCHIVO 1/5 · PARADOJA ONEI ]',
                `- Potencia fotovoltaica instalada: ${formatearPct(rp.potenciaFvPct)}`,
                `- Generación fotovoltaica real: ${formatearPct(rp.generacionFvPct)}`,
                `- Generación total: ${formatearPct(rp.generacionTotalPct)}`,
                'Se instala más, se genera menos: esa divergencia es la pista.'
            ],
            limite: 'Límite honesto: los registros sugieren una posible ineficiencia operativa; no prueban su causa. Fuente: ONEI, Anuarios Estadísticos (2023).'
        };
    }

    function evidenciaNasa(datos) {
        const meses = datos.climaNasa.meses;
        const maxIrr = meses.reduce((a, m) => (!a || m.irradiancia > a.irradiancia ? m : a), null);
        const minIrr = meses.reduce((a, m) => (!a || m.irradiancia < a.irradiancia ? m : a), null);
        const maxTemp = meses.reduce((a, m) => (!a || m.temperatura > a.temperatura ? m : a), null);
        const resumen = `Sol máximo en ${maxIrr.nombre} (${formatear(maxIrr.irradiancia, 2)} kWh/m²/día) y calor máximo también en ${maxTemp.nombre} (${formatear(maxTemp.temperatura)} °C).`;
        return {
            resumen,
            lineas: [
                '[ ARCHIVO 2/5 · CLIMA NASA ]',
                `- Máxima irradiancia: ${maxIrr.nombre}, ${formatear(maxIrr.irradiancia, 2)} kWh/m²/día`,
                `- Mínima irradiancia: ${minIrr.nombre}, ${formatear(minIrr.irradiancia, 2)} kWh/m²/día`,
                `- Mes más cálido: ${maxTemp.nombre}, ${formatear(maxTemp.temperatura)} °C`,
                'Sol de sobra, calor letal: el recurso existe, el rendimiento sufre.'
            ],
            limite: 'Límite honesto: NASA POWER en un punto (23.13N, -82.38W); no describe cada rincón de la isla ni el tejado de nadie.'
        };
    }

    function evidenciaOsint(datos) {
        const registros = datos.osint.registros.length;
        const negativa = datos.metodologia.negativaEstatalPct;
        const resumen = `${registros} registros de prensa reunidos tras un ${negativa} % de negativa estatal a dar datos.`;
        return {
            resumen,
            lineas: [
                '[ ARCHIVO 3/5 · RASTREO OSINT ]',
                `- Registros documentados en prensa: ${registros}`,
                `- Negativa estatal a entregar datos: ${negativa} %`,
                'Cuando la puerta oficial se cierra, la prensa deja huellas.'
            ],
            limite: 'Límite honesto: cada registro consta en prensa, pero su posición en el mapa es ilustrativa y el enlace lleva a la portada del medio, no a la noticia concreta.'
        };
    }

    function evidenciaVoces(datos) {
        const n = datos.motivaciones.n;
        const menciones = datos.motivaciones.menciones
            .map((m) => `${m.etiqueta.toLowerCase()} ${m.menciones}`)
            .join(' · ');
        const supervivencia = datos.motivaciones.menciones[0];
        const resumen = `${supervivencia.menciones} de ${n} mencionaron supervivencia ante los apagones.`;
        return {
            resumen,
            lineas: [
                '[ ARCHIVO 4/5 · VOCES N=' + n + ' ]',
                `- Menciones por motivación: ${menciones}`,
                'Nadie instaló un panel por moda: lo instalaron para aguantar.'
            ],
            limite: `Límite honesto: muestra no probabilística por conveniencia (bola de nieve), N=${n}; una persona puede aportar varias menciones. No se generaliza a toda Cuba.`
        };
    }

    function evidenciaTrazabilidad(datos) {
        const negativa = datos.metodologia.negativaEstatalPct;
        const n = datos.motivaciones.n;
        const resumen = 'Cada conjunto declara fuente y estado; lo que no se puede afirmar también consta.';
        return {
            resumen,
            lineas: [
                '[ ARCHIVO 5/5 · TRAZABILIDAD ]',
                '- ONEI y NASA POWER: documentados.',
                '- OSINT: registros de prensa, posición ilustrativa.',
                `- Voces: muestra N=${n}, no probabilística.`,
                '- Calculadora: valores orientativos y editables.',
                'Rescatar un dato también es rescatar su límite.'
            ],
            limite: `Qué no se puede afirmar: causalidad de la paradoja, representatividad nacional de las ${n} voces, ni ubicación exacta de los nodos OSINT. Sesgo de no respuesta estatal: ${negativa} %.`
        };
    }

    const ARCHIVOS = [
        { id: 'onei', comando: 'onei', alias: ['paradoja'], titulo: 'Paradoja ONEI', construir: evidenciaOnei },
        { id: 'nasa', comando: 'nasa', alias: ['clima'], titulo: 'Clima NASA', construir: evidenciaNasa },
        { id: 'osint', comando: 'osint', alias: ['rastreo', 'mapa'], titulo: 'Rastreo OSINT', construir: evidenciaOsint },
        { id: 'voces', comando: 'voces', alias: ['desclasificar', 'testimonios', 'encuestas'], titulo: 'Voces N=32', construir: evidenciaVoces },
        { id: 'trazabilidad', comando: 'trazabilidad', alias: ['fuentes', 'limites', 'boveda'], titulo: 'Trazabilidad', construir: evidenciaTrazabilidad }
    ];

    const COMANDOS_SISTEMA = [
        { comando: 'help', alias: ['ayuda', 'comandos'], descripcion: 'lista de comandos' },
        { comando: 'estado', alias: ['status', 'bateria'], descripcion: 'batería y progreso' },
        { comando: 'expediente', alias: ['evidencias'], descripcion: 'evidencias recuperadas' },
        { comando: 'iniciar', alias: ['empezar', 'mision'], descripcion: 'iniciar o continuar la misión' },
        { comando: 'dossier', alias: ['veredicto'], descripcion: 'dossier final (al completar)' },
        { comando: 'reiniciar', alias: ['reset'], descripcion: 'reiniciar la misión' },
        { comando: 'clear', alias: ['limpiar'], descripcion: 'limpiar la terminal' }
    ];

    // --- Estado ---

    function estadoInicial(mejorRango) {
        return {
            fase: 'sin-iniciar', // sin-iniciar | activa | apagada | completada
            bateria: BATERIA_INICIAL,
            evidencias: [],      // ids de ARCHIVOS, en orden de recuperación
            reintentos: 0,
            mejorRango: RANGOS.includes(mejorRango) ? mejorRango : null
        };
    }

    function clonar(estado) {
        return { ...estado, evidencias: [...estado.evidencias] };
    }

    function rango(bateria, reintentos) {
        let nivel = bateria >= 35 ? 2 : bateria >= 15 ? 1 : 0;
        // Reintentar conserva lo aprendido, pero el rango premia llegar
        // de una vez: cada apagón baja el techo un escalón.
        nivel = Math.min(nivel, Math.max(0, 2 - (reintentos || 0)));
        return RANGOS[nivel];
    }

    function mejorDe(a, b) {
        if (!a) return b || null;
        if (!b) return a;
        return RANGOS.indexOf(a) >= RANGOS.indexOf(b) ? a : b;
    }

    // --- Comandos ---

    function normalizar(entrada) {
        return String(entrada || '')
            .trim()
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/\s+/g, ' ');
    }

    function todosLosComandos() {
        const lista = [];
        ARCHIVOS.forEach((a) => lista.push(a.comando, ...a.alias));
        COMANDOS_SISTEMA.forEach((c) => lista.push(c.comando, ...c.alias));
        return lista;
    }

    function distancia(a, b) {
        const filas = Array.from({ length: a.length + 1 }, (_, i) => [i]);
        for (let j = 1; j <= b.length; j += 1) filas[0][j] = j;
        for (let i = 1; i <= a.length; i += 1) {
            for (let j = 1; j <= b.length; j += 1) {
                filas[i][j] = Math.min(
                    filas[i - 1][j] + 1,
                    filas[i][j - 1] + 1,
                    filas[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
                );
            }
        }
        return filas[a.length][b.length];
    }

    function sugerencia(palabra) {
        if (!palabra) return null;
        let mejor = null;
        let mejorDistancia = Infinity;
        todosLosComandos().forEach((candidato) => {
            const d = distancia(palabra, candidato);
            const prefijo = candidato.startsWith(palabra) || palabra.startsWith(candidato);
            const efectiva = prefijo ? Math.min(d, 1) : d;
            if (efectiva < mejorDistancia) { mejorDistancia = efectiva; mejor = candidato; }
        });
        return mejorDistancia <= 2 ? mejor : null;
    }

    function buscarArchivo(palabra) {
        return ARCHIVOS.find((a) => a.comando === palabra || a.alias.includes(palabra)) || null;
    }
    function buscarSistema(palabra) {
        return COMANDOS_SISTEMA.find((c) => c.comando === palabra || c.alias.includes(palabra)) || null;
    }

    function lineasAyuda(estado) {
        const lineas = ['[ COMANDOS DE LA MISIÓN ]'];
        ARCHIVOS.forEach((a) => {
            const marca = estado.evidencias.includes(a.id) ? '✓' : '·';
            lineas.push(`${marca} ${a.comando} — archivo: ${a.titulo} (${COSTE_ARCHIVO} de batería la primera vez)`);
        });
        COMANDOS_SISTEMA.forEach((c) => lineas.push(`· ${c.comando} — ${c.descripcion} (gratis)`));
        lineas.push('· clima [mes] — consultar un mes NASA sin gastar archivo (gratis)');
        return lineas;
    }

    function lineasEstado(estado) {
        const faseTexto = {
            'sin-iniciar': 'sin iniciar',
            activa: 'en curso',
            apagada: 'terminal apagada (puedes reintentar)',
            completada: 'completada'
        }[estado.fase];
        return [
            `[ ESTADO ] Misión ${faseTexto}.`,
            `Batería de misión: ${Math.round(estado.bateria)} % · Evidencias: ${estado.evidencias.length}/${ARCHIVOS.length}`
                + (estado.reintentos ? ` · Reintentos: ${estado.reintentos}` : '')
                + (estado.mejorRango ? ` · Mejor rango: ${estado.mejorRango}` : '')
        ];
    }

    function lineasExpediente(estado, datos) {
        if (!estado.evidencias.length) {
            return ['[ EXPEDIENTE ] Vacío todavía. Recupera un archivo: onei, nasa, osint, voces, trazabilidad.'];
        }
        const lineas = [`[ EXPEDIENTE · ${estado.evidencias.length}/${ARCHIVOS.length} ]`];
        ARCHIVOS.forEach((a) => {
            if (estado.evidencias.includes(a.id)) {
                lineas.push(`✓ ${a.titulo} — ${a.construir(datos).resumen}`);
            } else {
                lineas.push(`· ${a.titulo} — pendiente (comando: ${a.comando})`);
            }
        });
        return lineas;
    }

    function textoDossier(estado, datos) {
        const rangoFinal = rango(estado.bateria, estado.reintentos);
        const lineas = [
            'DOSSIER DE OPERADORA — Termodinámica del Silencio',
            `Rango: ${rangoFinal} · Batería restante: ${Math.round(estado.bateria)} %`
                + (estado.reintentos ? ` · Reintentos: ${estado.reintentos}` : ''),
            `Evidencias recuperadas: ${estado.evidencias.length}/${ARCHIVOS.length}`,
            ''
        ];
        ARCHIVOS.forEach((a) => {
            if (estado.evidencias.includes(a.id)) {
                const ev = a.construir(datos);
                lineas.push(`✓ ${a.titulo}: ${ev.resumen}`);
                lineas.push(`  ${ev.limite}`);
            }
        });
        lineas.push('', `«${FRASE_CIERRE}»`, '— Investigación y data storytelling por Jenedy Juárez');
        return lineas.join('\n');
    }

    function iniciar(estado) {
        const nuevo = clonar(estado);
        if (nuevo.fase === 'completada') {
            return { estado: nuevo, tipo: 'info', lineas: ['La misión ya está completada. Escribe dossier o reiniciar para jugar otra vez.'] };
        }
        if (nuevo.fase === 'apagada') {
            nuevo.fase = 'activa';
            nuevo.bateria = BATERIA_INICIAL;
            nuevo.reintentos += 1;
            return {
                estado: nuevo, tipo: 'reintento',
                lineas: [
                    '⚡ Batería de emergencia conectada. Conservas tus evidencias; el rango máximo baja un escalón.',
                    ...lineasEstado(nuevo)
                ]
            };
        }
        const reanudando = nuevo.fase === 'activa' || nuevo.evidencias.length > 0;
        nuevo.fase = 'activa';
        return {
            estado: nuevo, tipo: 'inicio',
            lineas: reanudando
                ? ['Misión reanudada donde la dejaste.', ...lineasEstado(nuevo)]
                : [
                    'MISIÓN DE RESCATE DE DATOS',
                    `Recupera los ${ARCHIVOS.length} archivos antes de que la batería se agote. Cada archivo nuevo cuesta ${COSTE_ARCHIVO} de batería; help y estado son gratis.`,
                    'Comandos: onei · nasa · osint · voces · trazabilidad (o toca los botones).',
                    ...lineasEstado(nuevo)
                ]
        };
    }

    function reiniciar(estado) {
        return {
            estado: estadoInicial(estado.mejorRango), tipo: 'reinicio',
            lineas: ['Misión reiniciada. Batería al 100 % y expediente vacío; tu mejor rango se conserva. Pulsa «Iniciar misión» o escribe iniciar.']
        };
    }

    // Drenaje por tiempo: solo en experiencia completa. En modo tranquilo
    // o con movimiento reducido la batería solo baja por comandos.
    function drenar(estado, segundos, tranquilo) {
        if (tranquilo || estado.fase !== 'activa' || segundos <= 0) {
            return { estado, tipo: 'sin-cambio', lineas: [] };
        }
        const nuevo = clonar(estado);
        nuevo.bateria = Math.max(0, nuevo.bateria - segundos / SEGUNDOS_POR_PUNTO);
        if (nuevo.bateria <= 0) {
            nuevo.fase = 'apagada';
            return {
                estado: nuevo, tipo: 'apagon',
                lineas: [
                    '🔌 La batería se agotó y la terminal se apaga…',
                    'Lo aprendido no se pierde: tus evidencias quedan en el expediente.',
                    'Pulsa «Reintentar» o escribe iniciar para conectar la batería de emergencia.'
                ]
            };
        }
        return { estado: nuevo, tipo: 'drenaje', lineas: [] };
    }

    function completarSiToca(nuevo, lineas) {
        if (nuevo.evidencias.length < ARCHIVOS.length) return 'evidencia';
        nuevo.fase = 'completada';
        const rangoFinal = rango(nuevo.bateria, nuevo.reintentos);
        nuevo.mejorRango = mejorDe(nuevo.mejorRango, rangoFinal);
        lineas.push(
            '',
            '★ MISIÓN COMPLETADA: los 5 archivos están a salvo.',
            `Veredicto: se instala más, se genera menos — y ahora sabes también qué no se puede afirmar.`,
            `Rango obtenido: ${rangoFinal} (batería restante: ${Math.round(nuevo.bateria)} %).`,
            'Tu dossier de operadora está listo debajo de la terminal: descárgalo o compártelo.'
        );
        return 'completada';
    }

    // Punto de entrada único: interpreta una línea escrita o un chip.
    // Devuelve { estado, tipo, lineas, coste, evidenciaNueva }.
    function aplicarComando(estado, entrada, datos) {
        const texto = normalizar(entrada);
        if (!texto) return { estado, tipo: 'vacio', lineas: [], coste: 0 };
        const [palabra, ...resto] = texto.split(' ');

        // Consulta heredada: clima [mes] no gasta archivo ni batería.
        if (palabra === 'clima' && resto.length) {
            const mesesValidos = {
                ene: 'ene', enero: 'ene', feb: 'feb', febrero: 'feb', mar: 'mar', marzo: 'mar',
                abr: 'abr', abril: 'abr', may: 'may', mayo: 'may', jun: 'jun', junio: 'jun',
                jul: 'jul', julio: 'jul', ago: 'ago', agosto: 'ago', sep: 'sep', septiembre: 'sep',
                oct: 'oct', octubre: 'oct', nov: 'nov', noviembre: 'nov', dic: 'dic', diciembre: 'dic'
            };
            const clave = mesesValidos[resto[0]];
            const mes = clave && datos.climaNasa.meses.find((m) => m.clave === clave);
            if (!mes) {
                return { estado, tipo: 'error', coste: 0, lineas: ['[!] Mes no válido. Prueba: clima julio'] };
            }
            const perdida = mes.temperatura > 25 ? -Math.round((mes.temperatura - 25) * 1.5) : 0;
            return {
                estado, tipo: 'consulta', coste: 0,
                lineas: [
                    `[ NASA · ${mes.nombre.toUpperCase()} ]`,
                    `- Irradiancia: ${formatear(mes.irradiancia, 2)} kWh/m²/día`,
                    `- Temperatura: ${formatear(mes.temperatura)} °C`,
                    `- Pérdida de eficiencia orientativa: ${perdida} %`
                ]
            };
        }

        const sistema = buscarSistema(palabra);
        if (sistema) {
            switch (sistema.comando) {
                case 'help': return { estado, tipo: 'ayuda', coste: 0, lineas: lineasAyuda(estado) };
                case 'estado': return { estado, tipo: 'estado', coste: 0, lineas: lineasEstado(estado) };
                case 'expediente': return { estado, tipo: 'expediente', coste: 0, lineas: lineasExpediente(estado, datos) };
                case 'iniciar': return { ...iniciar(estado), coste: 0 };
                case 'reiniciar': return { ...reiniciar(estado), coste: 0 };
                case 'clear': return { estado, tipo: 'limpiar', coste: 0, lineas: [] };
                case 'dossier':
                    if (estado.fase !== 'completada') {
                        return { estado, tipo: 'info', coste: 0, lineas: [`El dossier se emite al recuperar los ${ARCHIVOS.length} archivos (llevas ${estado.evidencias.length}).`] };
                    }
                    return { estado, tipo: 'dossier', coste: 0, lineas: textoDossier(estado, datos).split('\n') };
                default: break;
            }
        }

        const archivo = buscarArchivo(palabra);
        if (archivo) {
            if (estado.fase === 'sin-iniciar') {
                return { estado, tipo: 'info', coste: 0, lineas: ['La misión aún no ha empezado: pulsa «Iniciar misión» o escribe iniciar.'] };
            }
            if (estado.fase === 'apagada') {
                return { estado, tipo: 'info', coste: 0, lineas: ['La terminal está apagada. Escribe iniciar para conectar la batería de emergencia; tus evidencias se conservan.'] };
            }
            const evidencia = archivo.construir(datos);
            if (estado.evidencias.includes(archivo.id)) {
                return {
                    estado, tipo: 'relectura', coste: 0,
                    lineas: [...evidencia.lineas, evidencia.limite, '(Ya estaba en tu expediente: releer es gratis.)']
                };
            }
            if (estado.bateria < COSTE_ARCHIVO) {
                const nuevo = clonar(estado);
                nuevo.bateria = 0;
                nuevo.fase = 'apagada';
                return {
                    estado: nuevo, tipo: 'apagon', coste: 0,
                    lineas: [
                        '🔌 No queda batería suficiente para abrir ese archivo y la terminal se apaga…',
                        'Lo aprendido no se pierde. Escribe iniciar para reintentar con la batería de emergencia.'
                    ]
                };
            }
            const nuevo = clonar(estado);
            nuevo.bateria = Math.max(0, nuevo.bateria - COSTE_ARCHIVO);
            nuevo.evidencias.push(archivo.id);
            const lineas = [
                ...evidencia.lineas,
                evidencia.limite,
                `✓ Evidencia clavada en el expediente (${nuevo.evidencias.length}/${ARCHIVOS.length}) · Batería: ${Math.round(nuevo.bateria)} %`
            ];
            const tipo = completarSiToca(nuevo, lineas);
            if (tipo !== 'completada' && nuevo.bateria <= 0) {
                nuevo.fase = 'apagada';
                lineas.push('🔌 Y justo entonces la batería se agota. Escribe iniciar para reintentar; lo recuperado se conserva.');
                return { estado: nuevo, tipo: 'apagon', coste: COSTE_ARCHIVO, evidenciaNueva: archivo.id, lineas };
            }
            return { estado: nuevo, tipo, coste: COSTE_ARCHIVO, evidenciaNueva: archivo.id, lineas };
        }

        const posible = sugerencia(palabra);
        return {
            estado, tipo: 'desconocido', coste: 0,
            lineas: [
                `[!] Comando no reconocido: ${palabra}`,
                posible ? `¿Quisiste decir «${posible}»? Escribe help para ver la lista.` : 'Escribe help para ver la lista de comandos.'
            ]
        };
    }

    // --- Persistencia (validada: un estado corrupto nunca rompe la página) ---

    function serializar(estado) {
        return JSON.stringify({
            fase: estado.fase,
            bateria: Math.round(estado.bateria),
            evidencias: estado.evidencias,
            reintentos: estado.reintentos,
            mejorRango: estado.mejorRango
        });
    }

    function deserializar(texto) {
        if (!texto) return estadoInicial();
        let crudo;
        try { crudo = JSON.parse(texto); } catch (e) { return estadoInicial(); }
        if (!crudo || typeof crudo !== 'object') return estadoInicial();
        const idsValidos = ARCHIVOS.map((a) => a.id);
        const evidencias = Array.isArray(crudo.evidencias)
            ? [...new Set(crudo.evidencias.filter((id) => idsValidos.includes(id)))]
            : [];
        const bateria = Number.isFinite(crudo.bateria)
            ? Math.min(BATERIA_INICIAL, Math.max(0, crudo.bateria))
            : BATERIA_INICIAL;
        let fase = ['sin-iniciar', 'activa', 'apagada', 'completada'].includes(crudo.fase)
            ? crudo.fase : 'sin-iniciar';
        // Coherencia: completada exige las 5 evidencias; sin batería, apagada.
        if (fase === 'completada' && evidencias.length < ARCHIVOS.length) fase = 'activa';
        if (evidencias.length >= ARCHIVOS.length) fase = 'completada';
        if (fase === 'activa' && bateria <= 0) fase = 'apagada';
        return {
            fase,
            bateria,
            evidencias,
            reintentos: Number.isInteger(crudo.reintentos) && crudo.reintentos >= 0 ? crudo.reintentos : 0,
            mejorRango: RANGOS.includes(crudo.mejorRango) ? crudo.mejorRango : null
        };
    }

    return {
        BATERIA_INICIAL,
        COSTE_ARCHIVO,
        SEGUNDOS_POR_PUNTO,
        CLAVE_ALMACEN,
        FRASE_CIERRE,
        RANGOS,
        ARCHIVOS,
        COMANDOS_SISTEMA,
        estadoInicial,
        rango,
        normalizar,
        sugerencia,
        lineasAyuda,
        lineasEstado,
        lineasExpediente,
        textoDossier,
        iniciar,
        reiniciar,
        drenar,
        aplicarComando,
        serializar,
        deserializar
    };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = MisionTerminal;
}
