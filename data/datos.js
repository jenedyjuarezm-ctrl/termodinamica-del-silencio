// datos.js — Datos de «La Resistencia de los Vatios» (Termodinámica del Silencio).
//
// Extraídos de app.js sin cambiar ninguna cifra. Cada conjunto declara su
// fuente y su estado (documentado, muestra N=32, OSINT, ilustrativo u
// orientativo) según consta en el código, la página y el README.
//
// Se carga con <script src="data/datos.js"> antes que app.js, sin fetch,
// para que funcione en local (file://) y en GitHub Pages. La guarda de
// module.exports solo actúa en Node (tests); en el navegador no hace nada.
const DATOS = {
    "meta": {
        "descripcion": "Datos de la experiencia extraídos de app.js sin cambiar ninguna cifra. Cada conjunto declara su fuente y estado según consta en el código, la página y el README del proyecto.",
        "nota": "Este archivo se carga con <script> (sin fetch) para que la página funcione en local (file://) y en GitHub Pages."
    },
    "paradojaOnei": {
        "fuente": "ONEI, Anuarios Estadísticos de Cuba (2023), capítulo 10: Minería y Energía (según consta en la página).",
        "estado": "documentado",
        "anios": [
            "2020",
            "2021",
            "2022"
        ],
        "series": [
            {
                "etiqueta": "Gen Total",
                "valores": [
                    19070.9,
                    17965.5,
                    15732.1
                ]
            },
            {
                "etiqueta": "Gen FV",
                "valores": [
                    260.8,
                    265.0,
                    241.5
                ]
            },
            {
                "etiqueta": "Potencia",
                "valores": [
                    221.5,
                    241.8,
                    263.0
                ]
            }
        ],
        "resumenPorcentual": {
            "nota": "Porcentajes citados en los textos de la página y en la terminal (comando onei).",
            "generacionTotalPct": -17.5,
            "potenciaFvPct": 18.7,
            "generacionFvPct": -7.4
        }
    },
    "climaNasa": {
        "fuente": "NASA POWER, parámetros ALLSKY_SFC_SW_DWN, T2M, RH2M; coordenadas 23.13N, -82.38W (según consta en la página).",
        "estado": "documentado",
        "unidades": {
            "irradiancia": "kWh/m²/día",
            "temperatura": "°C"
        },
        "meses": [
            {
                "clave": "ene",
                "nombreCorto": "Ene",
                "nombre": "Enero",
                "irradiancia": 3.55,
                "temperatura": 23.49
            },
            {
                "clave": "feb",
                "nombreCorto": "Feb",
                "nombre": "Febrero",
                "irradiancia": 4.75,
                "temperatura": 21.7
            },
            {
                "clave": "mar",
                "nombreCorto": "Mar",
                "nombre": "Marzo",
                "irradiancia": 5.6,
                "temperatura": 25.55
            },
            {
                "clave": "abr",
                "nombreCorto": "Abr",
                "nombre": "Abril",
                "irradiancia": 6.76,
                "temperatura": 25.77
            },
            {
                "clave": "may",
                "nombreCorto": "May",
                "nombre": "Mayo",
                "irradiancia": 7.21,
                "temperatura": 29.46
            },
            {
                "clave": "jun",
                "nombreCorto": "Jun",
                "nombre": "Junio",
                "irradiancia": 5.72,
                "temperatura": 28.08
            },
            {
                "clave": "jul",
                "nombreCorto": "Jul",
                "nombre": "Julio",
                "irradiancia": 6.84,
                "temperatura": 28.29
            },
            {
                "clave": "ago",
                "nombreCorto": "Ago",
                "nombre": "Agosto",
                "irradiancia": 5.9,
                "temperatura": 28.63
            },
            {
                "clave": "sep",
                "nombreCorto": "Sep",
                "nombre": "Septiembre",
                "irradiancia": 5.74,
                "temperatura": 28.39
            },
            {
                "clave": "oct",
                "nombreCorto": "Oct",
                "nombre": "Octubre",
                "irradiancia": 4.19,
                "temperatura": 26.71
            },
            {
                "clave": "nov",
                "nombreCorto": "Nov",
                "nombre": "Noviembre",
                "irradiancia": 3.94,
                "temperatura": 24.75
            },
            {
                "clave": "dic",
                "nombreCorto": "Dic",
                "nombre": "Diciembre",
                "irradiancia": 3.49,
                "temperatura": 23.12
            }
        ]
    },
    "inversionPorSector": {
        "fuente": "Valores presentados en la experiencia (capa 6.5); el código no declara una fuente separada para esta serie. Contexto del proyecto: trabajo de campo N=32 y registros OSINT.",
        "estado": "declarado-en-la-experiencia",
        "unidad": "kWp",
        "sectores": [
            {
                "etiqueta": "Residencias",
                "kwp": 2.0
            },
            {
                "etiqueta": "Locales",
                "kwp": 4.5
            },
            {
                "etiqueta": "Solineras",
                "kwp": 40.0
            }
        ]
    },
    "motivaciones": {
        "fuente": "Trabajo de campo propio: 32 encuestas presenciales con validación fotográfica de equipos (según consta en la página).",
        "estado": "muestra-no-probabilistica-n32",
        "nota": "Muestra no probabilística por conveniencia (bola de nieve). Menciones por motivación; una misma persona puede aportar más de una mención.",
        "n": 32,
        "menciones": [
            {
                "etiqueta": "Supervivencia",
                "menciones": 32
            },
            {
                "etiqueta": "Ahorro",
                "menciones": 5
            },
            {
                "etiqueta": "Ambiental",
                "menciones": 2
            }
        ]
    },
    "osint": {
        "fuente": "Inteligencia de fuentes abiertas (prensa): Granma, Trabajadores, ACN, CiberCuba, EFE, pv magazine y otros medios enlazados en cada registro (según consta en la página).",
        "estado": "registros-documentados-posicion-ilustrativa",
        "nota": "Cada nodo corresponde a un registro de esta lista interna (64 registros). La posición del nodo en pantalla es ilustrativa y aleatoria: NO es la ubicación geográfica de la instalación. El enlace de cada ficha apunta a la portada del medio citado, no a la noticia concreta.",
        "registros": [
            {
                "nombre": "El Girasol",
                "lugar": "Holguín",
                "fuenteUrl": "https://www.trabajadores.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Virginia",
                "lugar": "Santa Clara",
                "fuenteUrl": "https://www.granma.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "El Rampeño",
                "lugar": "Vedado",
                "fuenteUrl": "https://www.acn.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Solinera Cerro",
                "lugar": "Cerro",
                "fuenteUrl": "https://oncubanews.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Playa Mégano",
                "lugar": "Playa",
                "fuenteUrl": "https://www.efe.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Leos Sandino",
                "lugar": "Pinar del Río",
                "fuenteUrl": "https://okdiario.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Alemanes Express",
                "lugar": "Santa Clara",
                "fuenteUrl": "https://www.cibercuba.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Ciro Redondo",
                "lugar": "Ciego de Ávila",
                "fuenteUrl": "https://www.cibercuba.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Maisí",
                "lugar": "Guantánamo",
                "fuenteUrl": "https://www.cibercuba.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Imías",
                "lugar": "Guantánamo",
                "fuenteUrl": "https://www.cibercuba.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "San Justo",
                "lugar": "Guantánamo",
                "fuenteUrl": "https://www.cibercuba.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Crombet",
                "lugar": "Guantánamo",
                "fuenteUrl": "https://www.cibercuba.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Guantánamo Cap",
                "lugar": "Guantánamo",
                "fuenteUrl": "https://www.cibercuba.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Villa Clara 1",
                "lugar": "Santa Clara",
                "fuenteUrl": "https://www.cibercuba.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Villa Clara 2",
                "lugar": "Camajuaní",
                "fuenteUrl": "https://www.cibercuba.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Villa Clara 3",
                "lugar": "Sagua",
                "fuenteUrl": "https://www.cibercuba.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Villa Clara 4",
                "lugar": "Placetas",
                "fuenteUrl": "https://www.cibercuba.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Villa Clara 5",
                "lugar": "Manicaragua",
                "fuenteUrl": "https://www.cibercuba.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Villa Clara 6",
                "lugar": "Ranchuelo",
                "fuenteUrl": "https://www.cibercuba.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Villa Clara 7",
                "lugar": "Remedios",
                "fuenteUrl": "https://www.cibercuba.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Villa Clara 8",
                "lugar": "Caibarién",
                "fuenteUrl": "https://www.cibercuba.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Villa Clara 9",
                "lugar": "Quemado",
                "fuenteUrl": "https://www.cibercuba.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Villa Clara 10",
                "lugar": "Encrucijada",
                "fuenteUrl": "https://www.cibercuba.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Villa Clara 11",
                "lugar": "Santo Domingo",
                "fuenteUrl": "https://www.cibercuba.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Villa Clara 12",
                "lugar": "Cifuentes",
                "fuenteUrl": "https://www.cibercuba.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Villa Clara 13",
                "lugar": "Santa Clara",
                "fuenteUrl": "https://www.cibercuba.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Holguín 2",
                "lugar": "Holguín",
                "fuenteUrl": "https://www.trabajadores.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Holguín 3",
                "lugar": "Banes",
                "fuenteUrl": "https://www.trabajadores.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Holguín 4",
                "lugar": "Antilla",
                "fuenteUrl": "https://www.trabajadores.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Holguín 5",
                "lugar": "Mayarí",
                "fuenteUrl": "https://www.trabajadores.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Holguín 6",
                "lugar": "Moa",
                "fuenteUrl": "https://www.trabajadores.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Holguín 7",
                "lugar": "Gibara",
                "fuenteUrl": "https://www.trabajadores.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "ELAM",
                "lugar": "La Habana",
                "fuenteUrl": "https://www.pv-magazine-latam.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Aguas Habana",
                "lugar": "La Habana",
                "fuenteUrl": "https://www.acn.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Cubaenergia",
                "lugar": "La Habana",
                "fuenteUrl": "https://www.pv-magazine-latam.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Ktech Energy",
                "lugar": "La Habana",
                "fuenteUrl": "https://ktechsolar.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "RENOVA Trifásico",
                "lugar": "La Habana",
                "fuenteUrl": "https://renova.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "RENOVA Playa",
                "lugar": "Playa",
                "fuenteUrl": "https://renova.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Estación 5ta Avenida",
                "lugar": "Guanabo",
                "fuenteUrl": "https://www.granma.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Etecsa",
                "lugar": "Pinar del Río",
                "fuenteUrl": "https://www.trabajadores.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Vo Thi Thang",
                "lugar": "Playa",
                "fuenteUrl": "https://vietnam.vn/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Vietnam Heroico",
                "lugar": "La Habana",
                "fuenteUrl": "https://vietnam.vn/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Le Van Tam",
                "lugar": "La Habana",
                "fuenteUrl": "https://vietnam.vn/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Nguyen Van Troi",
                "lugar": "Cerro",
                "fuenteUrl": "https://vietnam.vn/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Politécnico HCM",
                "lugar": "La Habana",
                "fuenteUrl": "https://vietnam.vn/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Finlay",
                "lugar": "La Habana",
                "fuenteUrl": "https://www.pv-magazine-latam.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Hosp Pediátrico",
                "lugar": "La Habana",
                "fuenteUrl": "https://www.pv-magazine-latam.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Bluesafe",
                "lugar": "La Habana",
                "fuenteUrl": "https://bluesafe.biz/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Cujae",
                "lugar": "Cotorro",
                "fuenteUrl": "https://www.mindus.gob.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Parque Cujae",
                "lugar": "Cotorro",
                "fuenteUrl": "https://www.pv-magazine-latam.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "UNAH",
                "lugar": "Mayabeque",
                "fuenteUrl": "https://www.acn.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Policlínico Portuondo",
                "lugar": "Marianao",
                "fuenteUrl": "https://www.radiometropolitana.icrt.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Mipyme Jolyni",
                "lugar": "La Habana",
                "fuenteUrl": "https://www.efe.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Cesáreo Fernández",
                "lugar": "Playa",
                "fuenteUrl": "https://vietnam.vn/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Nguyen Van Troi 10 Oct",
                "lugar": "10 de Octubre",
                "fuenteUrl": "https://vietnam.vn/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "RENOVA Híbrido",
                "lugar": "La Habana",
                "fuenteUrl": "https://renova.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "RENOVA Marquesina",
                "lugar": "La Habana",
                "fuenteUrl": "https://renova.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "RENOVA Off-Grid",
                "lugar": "La Habana",
                "fuenteUrl": "https://renova.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "EXPOCUBA",
                "lugar": "Boyeros",
                "fuenteUrl": "https://www.cubadebate.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Parque Naranjito",
                "lugar": "Boyeros",
                "fuenteUrl": "https://www.cubahora.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Parque Guanabo",
                "lugar": "Habana Este",
                "fuenteUrl": "https://www.radioreloj.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "RENOVA 60kW",
                "lugar": "La Habana",
                "fuenteUrl": "https://renova.cu/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Ktech 36kW",
                "lugar": "La Habana",
                "fuenteUrl": "https://ktechsolar.com/",
                "tipo": "registro-osint"
            },
            {
                "nombre": "Estación Vía Blanca",
                "lugar": "Vía Blanca",
                "fuenteUrl": "https://www.granma.cu/",
                "tipo": "registro-osint"
            }
        ]
    },
    "testimonios": {
        "fuente": "Trabajo de campo propio N=32 (según consta en la página); citas sin atribución individual en la experiencia.",
        "estado": "muestra-no-probabilistica-n32",
        "textos": [
            "“No lo compré por ecología. Para que no se dañe la carne.”",
            "“El sol es lo único gratis.”"
        ]
    },
    "metodologia": {
        "fuente": "Metodología declarada en la propia página (capas 5-7 y bóveda de datos).",
        "estado": "declarado-en-la-experiencia",
        "encuestadosN": 32,
        "registrosOsint": 64,
        "negativaEstatalPct": 90
    },
    "interfaz": {
        "estado": "ilustrativo",
        "nota": "Elemento narrativo de la experiencia, no una métrica en vivo.",
        "contadorVistas": "32"
    },
    "calculadora": {
        "estado": "orientativo-editable",
        "nota": "Valores por defecto ORIENTATIVOS para empezar a calcular, no datos medidos del proyecto ni de ningún equipo concreto. La persona usuaria debe sustituirlos por los vatios reales de sus equipos (placa o manual).",
        "equipos": [
            {
                "id": "refrigerador",
                "nombre": "Refrigerador",
                "watts": 150,
                "cantidad": 1,
                "seleccionado": true
            },
            {
                "id": "ventilador",
                "nombre": "Ventilador",
                "watts": 60,
                "cantidad": 1,
                "seleccionado": true
            },
            {
                "id": "luces",
                "nombre": "Luces LED (conjunto)",
                "watts": 40,
                "cantidad": 1,
                "seleccionado": true
            },
            {
                "id": "tv",
                "nombre": "TV",
                "watts": 80,
                "cantidad": 1,
                "seleccionado": false
            },
            {
                "id": "router",
                "nombre": "Router / internet",
                "watts": 10,
                "cantidad": 1,
                "seleccionado": true
            },
            {
                "id": "telefonos",
                "nombre": "Carga de teléfonos",
                "watts": 15,
                "cantidad": 1,
                "seleccionado": true
            },
            {
                "id": "laptop",
                "nombre": "Laptop",
                "watts": 65,
                "cantidad": 1,
                "seleccionado": false
            },
            {
                "id": "bomba",
                "nombre": "Bomba de agua pequeña",
                "watts": 370,
                "cantidad": 1,
                "seleccionado": false
            }
        ],
        "parametros": {
            "horasApagon": 12,
            "perdidasPct": 20,
            "descargaUtilPct": 80,
            "margenPct": 25,
            "horasSolPico": 4.5,
            "wattsPorPanel": 550
        }
    }
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = DATOS;
}
