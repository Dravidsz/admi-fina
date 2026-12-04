/* ============================================================================
   ia.js — Módulo 10: asistente de IA
   ----------------------------------------------------------------------------
   Página que simula conectar un modelo de IA con el aplicativo. Tiene dos
   modos:

     · SIMULACIÓN LOCAL — el asistente responde con las cifras que produce el
       motor, sin conexión y sin clave. Es el modo por omisión: funciona
       abriendo el archivo en el disco y sirve para ver cómo se comporta el
       módulo.

     · CONEXIÓN REAL — el navegador envía la pregunta y el contexto
       financiero a un endpoint (OpenAI, Anthropic, Gemini, Ollama o uno
       propio) y muestra la respuesta del modelo.

   En ambos casos el modelo recibe el mismo contexto: un resumen estructurado
   de los estados financieros, armado con el motor en el momento de la
   pregunta. La clave nunca se envía a la aplicación: va al endpoint que el
   usuario eligió, y queda guardada en este navegador.
   ========================================================================== */

/* ── 1 · Configuración ───────────────────────────────────────────────────── */

const CLAVE_IA = 'altamira_ia';

/**
 * Proveedores que se pueden conectar.
 * `clave` indica si el endpoint exige una API key.
 */
const PROVEEDORES_IA = [
    {
        id: 'local',
        nombre: 'Simulación local',
        modelo: '',
        endpoint: '',
        clave: false,
        ayuda: 'Responde con las cifras del aplicativo, sin salir de esta pestaña.'
    },
    {
        id: 'openai',
        nombre: 'OpenAI',
        modelo: 'gpt-4o-mini',
        endpoint: 'https://api.openai.com/v1/chat/completions',
        clave: true,
        ayuda: 'Compatible con la API de chat. Necesita una clave que empiece por «sk-».'
    },
    {
        id: 'anthropic',
        nombre: 'Anthropic',
        modelo: 'claude-3-5-sonnet-latest',
        endpoint: 'https://api.anthropic.com/v1/messages',
        clave: true,
        ayuda: 'La clave se manda en la cabecera «x-api-key».'
    },
    {
        id: 'gemini',
        nombre: 'Google Gemini',
        modelo: 'gemini-1.5-flash',
        endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent',
        clave: true,
        ayuda: 'La clave va en la dirección, como parámetro «key».'
    },
    {
        id: 'ollama',
        nombre: 'Ollama (en este equipo)',
        modelo: 'llama3.1',
        endpoint: 'http://localhost:11434/api/chat',
        clave: false,
        ayuda: 'Servidor local de Ollama. No necesita clave ni conexión a internet.'
    },
    {
        id: 'propio',
        nombre: 'Endpoint propio',
        modelo: '',
        endpoint: '',
        clave: false,
        ayuda: 'Cualquier servicio que hable el formato de OpenAI: { model, messages }.'
    }
];

/** Configuración por omisión. */
function configIAPorDefecto() {
    return {
        proveedor: 'local',
        modelo: '',
        endpoint: '',
        clave: '',
        proxy: false,
        contexto: 'resumido'
    };
}

/**
 * Lee la configuración guardada.
 * La clave se guarda en este navegador: la interfaz lo avisa, porque en una
 * máquina compartida la clave queda al alcance de quien use el equipo.
 */
function leerConfigIA() {
    const base = configIAPorDefecto();
    let guardada = null;
    try {
        guardada = almacenamiento.get(CLAVE_IA);
    } catch (e) {
        guardada = null;
    }
    if (!guardada) return base;
    try {
        const datos = JSON.parse(guardada);
        return Object.assign(base, datos || {});
    } catch (e) {
        return base;
    }
}

/** Guarda la configuración de la conexión. */
function guardarConfigIA(config) {
    try {
        almacenamiento.set(CLAVE_IA, JSON.stringify(config));
    } catch (e) {
        // Sin almacenamiento la conexión sigue funcionando en memoria.
    }
}

/** Datos del proveedor elegido. */
function proveedorIA(config) {
    return PROVEEDORES_IA.find(p => p.id === config.proveedor) || PROVEEDORES_IA[0];
}

/**
 * Comprueba que la configuración esté completa.
 * Devuelve { ok, mensaje }: no intenta llamar a la red, sólo dice qué falta.
 */
function validarConfigIA(config) {
    if (config.proveedor === 'local') {
        return { ok: true, mensaje: 'Listo para responder sin conexión.' };
    }
    const proveedor = proveedorIA(config);

    if (!config.endpoint && !['openai', 'anthropic', 'gemini'].includes(config.proveedor)) {
        return { ok: false, mensaje: 'Falta la dirección del endpoint.' };
    }
    if (!config.modelo) {
        return { ok: false, mensaje: `Falta el nombre del modelo (por ejemplo «${proveedor.modelo || 'mi-modelo'}»).` };
    }
    if (proveedor.clave && !config.clave) {
        return { ok: false, mensaje: 'Falta la clave de la API.' };
    }
    if (config.proveedor === 'gemini' && config.endpoint.indexOf('{modelo}') >= 0 && !config.modelo) {
        return { ok: false, mensaje: 'El endpoint de Gemini necesita el nombre del modelo.' };
    }
    return { ok: true, mensaje: `Configuración completa para ${proveedor.nombre}. La conexión real se verifica con el primer mensaje.` };
}

/* ── 2 · Contexto que ve el modelo ───────────────────────────────────────── */

/**
 * Contexto financiero que se envía al modelo.
 *
 * Se arma con el motor en el momento de la pregunta: si el profesor edita
 * una cuenta, el contexto cambia. El nivel «resumido» manda lo esencial;
 * el «completo» añade el detalle de las cuentas con movimiento.
 *
 * @param {string} [nivel]  'resumido' (por omisión) o 'completo'.
 */
function contextoIA(nivel) {
    const accounts = appData.accounts;
    const params = appData.params;

    const inc24 = calcIncomeStatement(accounts, params, 2024);
    const inc25 = calcIncomeStatement(accounts, params, 2025);
    const bal23 = calcBalance(accounts, params, 2023);
    const bal24 = calcBalance(accounts, params, 2024);
    const bal25 = calcBalance(accounts, params, 2025);
    const flujo = calcCashFlow(accounts, params);
    const ratios = calcRatios(accounts, params);
    const dupont = calcDuPont(accounts, params);
    const validacion = validate(accounts, params);

    const contexto = {
        empresa: 'Industrias Plásticas Altamira, S.A.',
        tipo: 'análisis financiero académico',
        moneda: MONEDA,
        anios: [2023, 2024, 2025],
        cifras: {
            estadoResultados: {
                2024: {
                    ventas_brutas: inc24.ventasBrutas,
                    ventas_netas: inc24.ventasNetas,
                    costo_ventas: inc24.costoVentas,
                    utilidad_bruta: inc24.utilidadBruta,
                    gastos_operacion: inc24.gastosOperativos,
                    utilidad_operacion: inc24.uaii,
                    utilidad_antes_isr: inc24.uai,
                    isr: inc24.isr,
                    utilidad_neta: inc24.utilidadNeta,
                    utilidad_por_accion: inc24.upa
                },
                2025: {
                    ventas_brutas: inc25.ventasBrutas,
                    ventas_netas: inc25.ventasNetas,
                    costo_ventas: inc25.costoVentas,
                    utilidad_bruta: inc25.utilidadBruta,
                    gastos_operacion: inc25.gastosOperativos,
                    utilidad_operacion: inc25.uaii,
                    utilidad_antes_isr: inc25.uai,
                    isr: inc25.isr,
                    utilidad_neta: inc25.utilidadNeta,
                    utilidad_por_accion: inc25.upa
                }
            },
            balance: {
                2023: {
                    activos: bal23.totalActivos,
                    pasivos: bal23.totalPasivos,
                    capital: bal23.capitalContable,
                    activo_circulante: bal23.activoCirculante,
                    pasivo_circulante: bal23.pasivoCirculante
                },
                2024: {
                    activos: bal24.totalActivos,
                    pasivos: bal24.totalPasivos,
                    capital: bal24.capitalContable,
                    activo_circulante: bal24.activoCirculante,
                    pasivo_circulante: bal24.pasivoCirculante
                },
                2025: {
                    activos: bal25.totalActivos,
                    pasivos: bal25.totalPasivos,
                    capital: bal25.capitalContable,
                    activo_circulante: bal25.activoCirculante,
                    pasivo_circulante: bal25.pasivoCirculante,
                    caja: bal25.caja,
                    cuentas_por_cobrar: bal25.cxcNetas,
                    inventarios: bal25.inventarioTotal,
                    depreciacion_acumulada: bal25.depreciacionAcumulada,
                    deuda_largo_plazo: bal25.pasivoLargoPlazo
                }
            },
            flujo_efectivo: {
                2024: {
                    operacion: flujo[2024].op.operacion,
                    inversion: flujo[2024].inv.inversion,
                    financiamiento: flujo[2024].fin.financiamiento,
                    flujo_libre: flujo[2024].flujoLibre,
                    caja_final: flujo[2024].cajaFin
                },
                2025: {
                    operacion: flujo[2025].op.operacion,
                    inversion: flujo[2025].inv.inversion,
                    financiamiento: flujo[2025].fin.financiamiento,
                    flujo_libre: flujo[2025].flujoLibre,
                    caja_final: flujo[2025].cajaFin
                }
            },
            razones: {
                2024: {},
                2025: {},
                referencia_industria: {}
            },
            dupont: {
                2024: { margen: dupont[2024].m, rotacion_activos: dupont[2024].t, apalancamiento: dupont[2024].L, roe: dupont[2024].roe },
                2025: { margen: dupont[2025].m, rotacion_activos: dupont[2025].t, apalancamiento: dupont[2025].L, roe: dupont[2025].roe },
                aportes_roe: dupont.aportes
            },
            validacion: {
                descuadre_balance_2025: bal25.diferencia,
                descuadre_caja_2025: flujo[2025].conciliacionCaja.diferencia,
                alertas: validacion.alerts.map(a => a.message)
            }
        }
    };

    RATIO_DEFS.forEach(def => {
        contexto.cifras.razones[2024][def.key] = ratios[2024][def.key].value;
        contexto.cifras.razones[2025][def.key] = ratios[2025][def.key].value;
        contexto.cifras.razones.referencia_industria[def.key] = ratios[2024][def.key].ref;
    });

    if (nivel === 'completo') {
        contexto.cuentas = accounts.map(acc => ({
            cuenta: acc.cuenta,
            grupo: acc.grupo,
            linea: acc.linea,
            saldo_2023: acc.saldo_2023,
            saldo_2024: acc.saldo_2024,
            debe_2025: acc.debe_2025,
            haber_2025: acc.haber_2025
        }));
        contexto.cifras.ventas_por_producto = {
            garrafones: appData.params.productos.garrafones,
            cubetas: appData.params.productos.cubetas
        };
    }

    return contexto;
}

/* ── 3 · Motor local ─────────────────────────────────────────────────────── */

/**
 * Normaliza una consulta para compararla con las palabras clave:
 * minúsculas y sin acentos.
 */
function normalizarConsulta(texto) {
    return String(texto || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Intenciones del asistente local.
 * Cada palabra clave tiene un peso: la más específica pesa más, de modo que
 * «razones fuera de la referencia» gana a «utilidad».
 */
const INTENCIONES_IA = [
    {
        id: 'razones',
        claves: {
            'fuera de la referencia': 4, 'contra la referencia': 4, 'razones': 3, 'razon': 2,
            'industria': 3, 'referencia': 2, 'liquidez': 2, 'rotacion': 2, 'semáforo': 2,
            'comparar con': 2, 'cumple': 1
        }
    },
    {
        id: 'descuadre',
        claves: {
            'descuadre': 4, 'descuadra': 4, 'cuadra': 3, 'cuadre': 3, 'no cuadra': 4,
            'diferencia': 2, 'alerta': 2, 'validacion': 2, 'contrapartida': 3
        }
    },
    {
        id: 'flujo',
        claves: {
            'flujo de efectivo': 4, 'flujo': 3, 'efectivo': 3, 'caja': 3, 'efectivo libre': 4,
            'fcf': 3, 'financiamiento': 2, 'inversion': 2, 'conciliacion': 3
        }
    },
    {
        id: 'capital_trabajo',
        claves: {
            'capital de trabajo': 4, 'cobranza': 3, 'cobrar': 3, 'inventario': 3, 'ppc': 4,
            'periodo promedio': 4, 'clientes': 2, 'morosidad': 3
        }
    },
    {
        id: 'deudas',
        claves: {
            'deuda': 3, 'deudas': 3, 'apalancamiento': 4, 'interes': 2, 'cobertura': 3,
            'préstamo': 2, 'bonos': 2, 'financiar': 2
        }
    },
    {
        id: 'acciones',
        claves: {
            'accion': 3, 'acciones': 3, 'upa': 4, 'utilidad por accion': 4, 'p/u': 4,
            'precio': 2, 'dividendo': 3, 'valor en libros': 4, 'borsa': 2
        }
    },
    {
        id: 'fiscal',
        claves: {
            'isr': 4, 'impuesto': 3, 'impuestos': 3, 'fiscal': 3, 'escudo': 3,
            'tributario': 3, 'panama': 1, 'descuento': 1
        }
    },
    {
        id: 'dupont',
        claves: {
            'dupont': 4, 'roe': 4, 'roa': 3, 'margen': 3, 'rotacion de activos': 3,
            'multiplicador': 3, 'rentabilidad': 2
        }
    },
    {
        id: 'estructura',
        claves: {
            'estructura': 3, 'financian': 3, 'financiamiento de los activos': 4,
            'composicion': 3, 'cuanto se financia': 4, 'activo circulante': 3,
            'activo fijo': 3, 'pasivo': 2
        }
    },
    {
        id: 'balance',
        claves: {
            'balance': 4, 'activo': 2, 'pasivo': 2, 'capital': 2, 'patrimonio': 3,
            'balance general': 4, 'situacion': 2
        }
    },
    {
        id: 'ventas',
        claves: {
            'ventas': 4, 'ingresos': 3, 'venta': 3, 'facturacion': 3, 'garrafon': 3,
            'garrafones': 3, 'cubeta': 3, 'cubetas': 3, 'precio': 2, 'volumen': 3,
            'unidades': 3, 'crecimiento': 2
        }
    },
    {
        id: 'utilidad',
        claves: {
            'utilidad': 4, 'utilidades': 4, 'ganancia': 4, 'beneficio': 3, 'rentable': 3,
            'cuanto gano': 4, 'resultado': 2
        }
    },
    {
        id: 'resumen',
        claves: {
            'resumen': 4, 'panorama': 4, 'como va': 4, 'como va la empresa': 4,
            'estado general': 4, 'diagnostico': 3, 'evaluacion': 2, 'reporte': 3,
            'que me puedes decir': 4
        }
    }
];

/**
 * Elige la intención de una consulta.
 * Devuelve { principal, secundaria }: la secundaria sirve cuando la pregunta
 * trae dos temas («las ventas y la utilidad»).
 */
function detectarIntencion(consulta) {
    const texto = normalizarConsulta(consulta);
    const puntajes = [];

    INTENCIONES_IA.forEach(intencion => {
        let puntos = 0;
        Object.keys(intencion.claves).forEach(clave => {
            if (texto.indexOf(clave) >= 0) puntos += intencion.claves[clave];
        });
        if (puntos > 0) puntajes.push({ id: intencion.id, puntos });
    });

    puntajes.sort((a, b) => b.puntos - a.puntos);
    if (puntajes.length === 0) return { principal: 'desconocido', secundaria: null };

    const principal = puntajes[0];
    const secundaria = (puntajes.length > 1 && puntajes[1].puntos >= 3 && puntajes[1].puntos >= principal.puntos * 0.6)
        ? puntajes[1].id
        : null;

    return { principal: principal.id, secundaria };
}

/* ── Respuestas del motor local ─────────────────────────────────────────── */

/**
 * Cada respuesta trae: un título, un resumen con las cifras, los puntos que
 * importan y, si aplica, el módulo donde se comprueba.
 */
function responderIA(intencion, consulta) {
    const accounts = appData.accounts;
    const params = appData.params;

    const inc24 = calcIncomeStatement(accounts, params, 2024);
    const inc25 = calcIncomeStatement(accounts, params, 2025);
    const bal23 = calcBalance(accounts, params, 2023);
    const bal24 = calcBalance(accounts, params, 2024);
    const bal25 = calcBalance(accounts, params, 2025);
    const flujo = calcCashFlow(accounts, params);
    const ratios = calcRatios(accounts, params);
    const dupont = calcDuPont(accounts, params);
    const validacion = validate(accounts, params);

    const pct = (v) => esNumero(v) ? fmtPct(v * 100) : TEXTO_SIN_DATOS;
    const deltaPct = (act, ant) => {
        if (!esNumero(act) || !esNumero(ant) || ant === 0) return TEXTO_SIN_DATOS;
        return fmtPct(((act - ant) / Math.abs(ant)) * 100);
    };

    switch (intencion) {
        case 'ventas': {
            const productos = appData.params.productos;
            return {
                titulo: 'Las ventas de 2025',
                resumen: `Las ventas netas suben de ${fmtMoney(inc24.ventasNetas)} en 2024 a
                    ${fmtMoney(inc25.ventasNetas)} en 2025: ${deltaPct(inc25.ventasNetas, inc24.ventasNetas)}
                    de crecimiento. Las ventas brutas son ${fmtMoney(inc25.ventasBrutas)} y las
                    devoluciones y descuentos se llevan ${fmtMoney(inc25.devoluciones)}.`,
                puntos: [
                    `El costo de ventas sube a ${fmtMoney(inc25.costoVentas)} (${deltaPct(inc25.costoVentas, inc24.costoVentas)}):
                     crece más que las ventas y por eso el margen se aprieta.`,
                    `La venta bruta viene de ${fmtNumero(productos.garrafones.unidades)} garrafones a
                     ${fmtMoney(productos.garrafones.precio)} y ${fmtNumero(productos.cubetas.unidades)} cubetas a
                     ${fmtMoney(productos.cubetas.precio)}.`,
                    `El margen bruto queda en ${pct(inc25.utilidadBruta / inc25.ventasNetas)} frente a
                     ${pct(inc24.utilidadBruta / inc24.ventasNetas)} en 2024.`
                ],
                modulo: 'income'
            };
        }

        case 'utilidad': {
            return {
                titulo: 'La utilidad de 2025',
                resumen: `La utilidad neta es ${fmtMoney(inc25.utilidadNeta)}, contra ${fmtMoney(inc24.utilidadNeta)}
                    en 2024: ${deltaPct(inc25.utilidadNeta, inc24.utilidadNeta)}. La utilidad operativa es
                    ${fmtMoney(inc25.uaii)} y el ISR del periodo, ${fmtMoney(inc25.isr)}.`,
                puntos: [
                    `Utilidad bruta ${fmtMoney(inc25.utilidadBruta)} (margen ${pct(inc25.utilidadBruta / inc25.ventasNetas)}).`,
                    `Gastos de operación ${fmtMoney(inc25.gastosOperativos)}, contra ${fmtMoney(inc24.gastosOperativos)} en 2024.`,
                    `Margen neto ${pct(ratios[2025].margenUtilidad.value)} frente a la referencia de industria
                     ${pct(ratios[2024].margenUtilidad.ref)}.`
                ],
                modulo: 'income'
            };
        }

        case 'dupont':
        case 'margen': {
            const aportes = dupont.aportes;
            return {
                titulo: 'El ROE, en tres factores',
                resumen: `El ROE pasa de ${pct(dupont[2024].roe)} a ${pct(dupont[2025].roe)}. La variación se reparte en
                    ${fmtPuntos(aportes.margen)} p.p. del margen, ${fmtPuntos(aportes.rotacion)} p.p. de la rotación de
                    activos y ${fmtPuntos(aportes.apalancamiento)} p.p. del apalancamiento.`,
                puntos: [
                    `Margen (m): ${pct(dupont[2025].m)} en 2025 contra ${pct(dupont[2024].m)} en 2024.`,
                    `Rotación de activos (t): ${fmtFactor(dupont[2025].t)} contra ${fmtFactor(dupont[2024].t)}.`,
                    `Multiplicador del capital (L): ${fmtFactor(dupont[2025].L)} contra ${fmtFactor(dupont[2024].L)}.`,
                    `ROA: ${pct(dupont[2025].roa)}; el resto del ROE lo aporta el apalancamiento.`
                ],
                modulo: 'ratios'
            };
        }

        case 'balance': {
            const descuadre = bal25.diferencia;
            return {
                titulo: 'El balance general',
                resumen: `El activo total de 2025 es ${fmtMoney(bal25.totalActivos)}: el circulante
                    ${fmtMoney(bal25.activoCirculante)}, el fijo neto ${fmtMoney(bal25.activoFijoNeto)} y los
                    otros activos ${fmtMoney(bal25.otrosActivosNetos)}. Lo financian ${fmtMoney(bal25.totalPasivos)}
                    de pasivos y ${fmtMoney(bal25.capitalContable)} de capital contable.`,
                puntos: [
                    `El balance ${Math.abs(descuadre) <= 0.005 ? 'cuadra' : `está descuadrado en ${fmtMoney(Math.abs(descuadre))}`}
                     en 2025. En 2024 el activo era ${fmtMoney(bal24.totalActivos)} y en 2023, ${fmtMoney(bal23.totalActivos)}.`,
                    `Capital de trabajo: ${fmtMoney(bal25.activoCirculante - bal25.pasivoCirculante)}.`,
                    `Caja ${fmtMoney(bal25.caja)}, cuentas por cobrar netas ${fmtMoney(bal25.cxcNetas)}
                     e inventarios ${fmtMoney(bal25.inventarioTotal)}.`
                ],
                modulo: 'balance'
            };
        }

        case 'estructura': {
            const pctActivos = (v) => esNumero(v) && bal25.totalActivos !== 0 ? fmtPct((v / bal25.totalActivos) * 100) : TEXTO_SIN_DATOS;
            return {
                titulo: 'Cómo se financian los activos',
                resumen: `De los ${fmtMoney(bal25.totalActivos)} de activo total en 2025, ${fmtMoney(bal25.totalPasivos)}
                    los financian los pasivos (${pctActivos(bal25.totalPasivos)}) y ${fmtMoney(bal25.capitalContable)}
                    el capital propio (${pctActivos(bal25.capitalContable)}).`,
                puntos: [
                    `Pasivo circulante ${fmtMoney(bal25.pasivoCirculante)}; pasivo a largo plazo ${fmtMoney(bal25.pasivoLargoPlazo)}.`,
                    `Deudas sobre activos: ${pct(ratios[2025].deudasActivos.value)}, con referencia de industria
                     ${pct(ratios[2024].deudasActivos.ref)}.`,
                    `En 2024 la estructura era ${pctActivos(bal24.totalPasivos)} de pasivo y
                     ${pctActivos(bal24.capitalContable)} de capital.`
                ],
                modulo: 'balance'
            };
        }

        case 'razones': {
            const lista = RATIO_DEFS.map(def => {
                const r24 = ratios[2024][def.key];
                const r25 = ratios[2025][def.key];
                const estado = getStatus(r25.value, r24.ref, r25.favorable, r25.motivo);
                return { def, r24, r25, estado };
            });
            const favorables = lista.filter(r => r.estado.key === 'favorable');
            const desfavorables = lista.filter(r => r.estado.key === 'desfavorable');

            return {
                titulo: 'Las razones contra la referencia de industria',
                resumen: `De las ${lista.length} razones, ${favorables.length} están a favor de la referencia y
                    ${desfavorables.length} en contra. El detalle está en la tabla de razones, con el semáforo
                    de cada ejercicio.`,
                puntos: lista.slice(0, 6).map(r => {
                    const valor = r.def.fmt(r.r25.value);
                    return `${r.def.nombre}: ${valor} en 2025 contra ${r.def.fmt(r.r24.ref)} de industria — ${r.estado.text.toLowerCase()}.`;
                }),
                modulo: 'ratios'
            };
        }

        case 'flujo': {
            const f = flujo[2025];
            const ajustes = [
                { nombre: 'Cuentas por cobrar', valor: f.op.efectoCartera },
                { nombre: 'Inventarios', valor: f.op.efectoInventario },
                { nombre: 'Proveedores', valor: f.op.efectoProveedores },
                { nombre: 'Gastos acumulados', valor: f.op.efectoGastosAcum },
                { nombre: 'ISR por pagar', valor: f.op.efectoIsrPorPagar },
                { nombre: 'Pagos anticipados', valor: f.op.efectoAnticipados }
            ].sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor)).slice(0, 3);

            return {
                titulo: 'El flujo de efectivo de 2025',
                resumen: `La operación genera ${fmtMoney(f.op.operacion)}, la inversión absorbe
                    ${fmtMoney(Math.abs(f.inv.inversion))} y el financiamiento ${f.fin.financiamiento >= 0 ? 'aporta' : 'exige'}
                    ${fmtMoney(Math.abs(f.fin.financiamiento))}. La caja pasa de ${fmtMoney(f.cajaInicio)} a
                    ${fmtMoney(f.cajaFin)}.`,
                puntos: [
                    `Flujo de efectivo libre: ${fmtMoney(f.flujoLibre)} (operación menos compra de activos fijos y dividendos pagados).`,
                    `La variación neta de la caja es ${fmtMoney(f.variacion)}; el balance dice una caja final de
                     ${fmtMoney(f.cajaFin)} y el flujo concilia con una diferencia de ${fmtMoney(f.conciliacionCaja.diferencia)}.`,
                    `Los tres ajustes que más mueven la operación: ${ajustes.map(a => `${a.nombre} (${fmtMoney(a.valor)})`).join(', ')}.`
                ],
                modulo: 'cashflow'
            };
        }

        case 'capital_trabajo': {
            return {
                titulo: 'Capital de trabajo y cobranza',
                resumen: `El capital de trabajo de 2025 es ${fmtMoney(bal25.activoCirculante - bal25.pasivoCirculante)}.
                    El periodo promedio de cobranza es ${fmtDays(ratios[2025].ppc.value)}, contra
                    ${fmtDays(ratios[2024].ppc.value)} en 2024 y una referencia de ${fmtDays(ratios[2024].ppc.ref)}.`,
                puntos: [
                    `Razón circulante ${fmtRatio(ratios[2025].razonCirculante.value)} y razón rápida
                     ${fmtRatio(ratios[2025].razonRapida.value)}.`,
                    `Cuentas por cobrar netas ${fmtMoney(bal25.cxcNetas)}; inventarios ${fmtMoney(bal25.inventarioTotal)}.`,
                    `Rotación de cuentas por cobrar ${fmtRatio(ratios[2025].rotacionCxc.value)} y de inventario
                     ${fmtRatio(ratios[2025].rotacionInventario.value)}.`
                ],
                modulo: 'ratios'
            };
        }

        case 'deudas': {
            return {
                titulo: 'Deuda y apalancamiento',
                resumen: `Los pasivos suman ${fmtMoney(bal25.totalPasivos)}: ${fmtMoney(bal25.pasivoCirculante)} de pasivo
                    circulante y ${fmtMoney(bal25.pasivoLargoPlazo)} de pasivo a largo plazo. Las deudas sobre activos
                    son ${pct(ratios[2025].deudasActivos.value)}.`,
                puntos: [
                    `Gastos por intereses ${fmtMoney(inc25.intereses)}; rotación del interés ganado
                     ${fmtRatio(ratios[2025].rotacionInteresGanado.value)}.`,
                    `Cobertura de cargos fijos ${fmtRatio(ratios[2025].coberturaCargosFijos.value)}.`,
                    `Multiplicador del capital ${fmtFactor(dupont[2025].L)}: apalancamiento ${fmtPuntos(dupont.aportes.apalancamiento)} p.p. del cambio del ROE.`
                ],
                modulo: 'balance'
            };
        }

        case 'acciones': {
            const indicadores = calcIndicators(accounts, params);
            const valores = indicadores.valoresAccion[2025];
            return {
                titulo: 'La acción',
                resumen: `La utilidad por acción de 2025 es ${fmtImporteND(valores.upa, valores.upaMotivo)} y el
                    valor en libros ${fmtImporteND(valores.valorLibro, valores.valorLibroMotivo)}. El dividendo por
                    acción es ${fmtImporteND(valores.divPorAccion, valores.divPorAccionMotivo)}.`,
                puntos: [
                    `Hay ${fmtNumero(params.acciones)} acciones comunes.`,
                    `La relación precio/utilidad es ${valores.pu !== null ? fmtRatio(valores.pu) : fmtND(valores.puMotivo)}:
                     hace falta el precio de mercado, que es un dato opcional del caso.`,
                    `El ROE de 2025 es ${pct(ratios[2025].roe.value)} y el margen ${pct(ratios[2025].margenUtilidad.value)}.`
                ],
                modulo: 'indicators'
            };
        }

        case 'fiscal': {
            const indicadores = calcIndicators(accounts, params);
            const tasaEfectiva = inc25.uai !== 0 ? (inc25.isr / inc25.uai) * 100 : null;
            return {
                titulo: 'El impuesto sobre la renta',
                resumen: `El ISR del periodo es ${fmtMoney(inc25.isr)}, sobre una utilidad antes de impuestos de
                    ${fmtMoney(inc25.uai)}: una tasa efectiva de ${esNumero(tasaEfectiva) ? fmtPct(tasaEfectiva) : TEXTO_SIN_DATOS}
                    (la tasa del caso es ${fmtPct(aNumero(params.isr, 0) * 100)}).`,
                puntos: [
                    `El escudo fiscal de 2025 —ahorro de ISR por depreciación y amortización— es
                     ${fmtMoney(indicadores.escudo.total)}.`,
                    `Sin depreciación ni amortización, la utilidad subiría
                     ${fmtMoney(indicadores.escudo.escenario.sinGastos.utilidadNeta - indicadores.escudo.escenario.conGastos.utilidadNeta)}
                     y el ISR ${fmtMoney(indicadores.escudo.escenario.sinGastos.isr - indicadores.escudo.escenario.conGastos.isr)}.`,
                    `El ISR por pagar en el balance es ${fmtMoney(bal25.isrPorPagar)}.`
                ],
                modulo: 'indicators'
            };
        }

        case 'descuadre': {
            const problemas = validacion.alerts.filter(a => a.type !== 'success');
            return {
                titulo: 'El estado de la captura',
                resumen: problemas.length === 0
                    ? 'Todos los controles cuadran: la balanza, el balance de los tres años y la caja del flujo de efectivo.'
                    : `Hay ${problemas.length} control${problemas.length === 1 ? '' : 'es'} que no cuadran: ${problemas.map(p => p.message).join(' · ')}`,
                puntos: [
                    `Balance 2025: descuadre de ${fmtMoney(validacion.balanceDiff)}.`,
                    `Balance 2024: descuadre de ${fmtMoney(validacion.balanceDiff2024)}; balance 2023:
                     ${fmtMoney(validacion.balanceDiff2023)}.`,
                    'El asistente de descuadre del módulo de captura propone la contrapartida exacta que falta.'
                ],
                modulo: 'capture'
            };
        }

        case 'resumen':
        default: {
            const problemas = validacion.alerts.filter(a => a.type !== 'success');
            return {
                titulo: 'Panorama de Altamira en 2025',
                resumen: `Ventas netas ${fmtMoney(inc25.ventasNetas)} (${deltaPct(inc25.ventasNetas, inc24.ventasNetas)}
                    contra 2024) y utilidad neta ${fmtMoney(inc25.utilidadNeta)} (${deltaPct(inc25.utilidadNeta, inc24.utilidadNeta)}).
                    El activo total es ${fmtMoney(bal25.totalActivos)} y el ROE ${pct(ratios[2025].roe.value)}.`,
                puntos: [
                    `El flujo de operación es ${fmtMoney(flujo[2025].op.operacion)} y la caja queda en ${fmtMoney(bal25.caja)}.`,
                    `El margen neto (${pct(ratios[2025].margenUtilidad.value)}) está ${getStatus(ratios[2025].margenUtilidad.value, ratios[2024].margenUtilidad.ref, 'mayor', null).text.toLowerCase()}
                     frente a la referencia de industria.`,
                    problemas.length === 0
                        ? 'Todos los controles de la captura cuadran.'
                        : `Hay ${problemas.length} control(es) sin cuadrar en la captura.`,
                    'Puedo responder por ventas, utilidad, balance, razones, flujo de efectivo, deuda, capital de trabajo, impuestos o la acción.'
                ],
                modulo: 'dashboard'
            };
        }
    }
}

/**
 * Respuesta del motor local ante una pregunta.
 * Devuelve la misma forma que usa la interfaz: título, resumen, puntos,
 * cifras y módulo de referencia.
 */
function consultaLocalIA(consulta) {
    const deteccion = detectarIntencion(consulta);
    const principal = responderIA(deteccion.principal, consulta);

    if (!deteccion.secundaria || deteccion.secundaria === deteccion.principal) return principal;

    const secundaria = responderIA(deteccion.secundaria, consulta);
    return {
        titulo: `${principal.titulo} · ${secundaria.titulo}`,
        resumen: `${principal.resumen}\n\n${secundaria.resumen}`,
        puntos: principal.puntos.concat(secundaria.puntos),
        modulo: principal.modulo
    };
}

/* ── 4 · Conexión real ───────────────────────────────────────────────────── */

/** Instrucciones que se envían al modelo con el contexto. */
const INSTRUCCIONES_IA = `Eres un analista financiero que responde en español de Panamá sobre el caso
de Industrias Plásticas Altamira, S.A. Usa únicamente las cifras del contexto JSON que accompanies la
pregunta: no inventes importes. Si el contexto no trae el dato, dilo. Da la respuesta en dos o tres
párrafos cortos, apoya los números con las magnitudes del contexto y termina con una recomendación
concreta. No uses tablas.`;

function instruccionIA(contexto) {
    return `${INSTRUCCIONES_IA}\n\nCONTEXTO FINANCIERO (JSON):\n${JSON.stringify(contexto)}`;
}

/**
 * Arma la petición según el proveedor.
 * Devuelve { url, headers, body }.
 */
function peticionIA(config, sistema, pregunta) {
    const proveedor = proveedorIA(config);

    switch (config.proveedor) {
        case 'openai':
            return {
                url: config.endpoint || 'https://api.openai.com/v1/chat/completions',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${config.clave}`
                },
                body: {
                    model: config.modelo,
                    temperature: 0.2,
                    messages: [
                        { role: 'system', content: sistema },
                        { role: 'user', content: pregunta }
                    ]
                }
            };

        case 'anthropic':
            return {
                url: config.endpoint || 'https://api.anthropic.com/v1/messages',
                headers: {
                    'Content-Type': 'application/json',
                    'x-api-key': config.clave,
                    'anthropic-version': '2023-06-01'
                },
                body: {
                    model: config.modelo,
                    max_tokens: 1200,
                    system: sistema,
                    messages: [{ role: 'user', content: pregunta }]
                }
            };

        case 'gemini': {
            const base = config.endpoint || 'https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent';
            const url = base.replace('{modelo}', encodeURIComponent(config.modelo))
                + (config.clave ? (base.indexOf('?') >= 0 ? '&' : '?') + 'key=' + encodeURIComponent(config.clave) : '');
            return {
                url,
                headers: { 'Content-Type': 'application/json' },
                body: {
                    contents: [{ role: 'user', parts: [{ text: `${sistema}\n\nPREGUNTA: ${pregunta}` }] }],
                    generationConfig: { temperature: 0.2 }
                }
            };
        }

        case 'ollama':
        case 'propio':
        default:
            return {
                url: config.endpoint,
                headers: Object.assign(
                    { 'Content-Type': 'application/json' },
                    config.clave ? { Authorization: `Bearer ${config.clave}` } : {}
                ),
                body: {
                    model: config.modelo,
                    stream: false,
                    messages: [
                        { role: 'system', content: sistema },
                        { role: 'user', content: pregunta }
                    ]
                }
            };
    }
}

/**
 * Saca el texto de la respuesta según la forma que devuelve cada proveedor.
 */
function extraerTextoIA(datos, textoCrudo) {
    if (datos && typeof datos === 'object') {
        // OpenAI, Ollama y endpoints compatibles
        if (Array.isArray(datos.choices) && datos.choices.length) {
            const eleccion = datos.choices[0];
            if (eleccion && eleccion.message && typeof eleccion.message.content === 'string') {
                return eleccion.message.content;
            }
            if (eleccion && typeof eleccion.text === 'string') return eleccion.text;
        }
        // Anthropic
        if (Array.isArray(datos.content) && datos.content.length) {
            const texto = datos.content
                .filter(bloque => bloque && bloque.type === 'text' && typeof bloque.text === 'string')
                .map(bloque => bloque.text)
                .join('\n');
            if (texto) return texto;
        }
        // Gemini
        if (Array.isArray(datos.candidates) && datos.candidates.length) {
            const partes = datos.candidates[0].content && datos.candidates[0].content.parts;
            if (Array.isArray(partes)) {
                const texto = partes.filter(p => p && typeof p.text === 'string').map(p => p.text).join('\n');
                if (texto) return texto;
            }
        }
        // Ollama en modo no-streaming devuelve `response`
        if (typeof datos.response === 'string') return datos.response;
        // Gemini con `text` plano
        if (typeof datos.text === 'string') return datos.text;
    }
    return typeof textoCrudo === 'string' && textoCrudo.trim() ? textoCrudo : '';
}

/**
 * Consulta al modelo.
 *
 * @returns {Promise<{ ok: boolean, texto?: string, error?: string }>}
 */
async function consultarIA(consulta, config) {
    const validacion = validarConfigIA(config);
    if (!validacion.ok) {
        return { ok: false, error: validacion.mensaje };
    }

    const contexto = contextoIA(config.contexto);
    const peticion = peticionIA(config, instruccionIA(contexto), consulta);

    if (!peticion.url) {
        return { ok: false, error: 'Falta la dirección del endpoint.' };
    }

    let respuesta;
    try {
        if (config.proxy) {
            // El proxy local (server.js) evita el bloqueo de CORS del navegador.
            respuesta = await fetch('/api/proxy', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    url: peticion.url,
                    method: 'POST',
                    headers: peticion.headers,
                    body: peticion.body
                })
            });
        } else {
            respuesta = await fetch(peticion.url, {
                method: 'POST',
                headers: peticion.headers,
                body: JSON.stringify(peticion.body)
            });
        }
    } catch (error) {
        return {
            ok: false,
            error: 'No se pudo alcanzar el endpoint: ' + (error && error.message ? error.message : 'error de red') +
                '. Si el navegador bloquea la llamada (CORS), activa «Enviar por el proxy local» o usa un servidor propio.'
        };
    }

    const textoCrudo = await respuesta.text();

    if (!respuesta.ok) {
        let detalle = textoCrudo;
        try {
            const datos = JSON.parse(textoCrudo);
            if (datos && datos.error) {
                detalle = typeof datos.error === 'string'
                    ? datos.error
                    : (datos.error.message || JSON.stringify(datos.error));
            }
        } catch (e) {
            // La respuesta no es JSON: se muestra tal cual, recortada.
        }
        return {
            ok: false,
            error: `El endpoint respondió ${respuesta.status} ${respuesta.statusText || ''}. ${String(detalle).slice(0, 400)}`.trim()
        };
    }

    let datos = null;
    try {
        datos = JSON.parse(textoCrudo);
    } catch (e) {
        datos = null;
    }

    const texto = extraerTextoIA(datos, textoCrudo);
    if (!texto) {
        return { ok: false, error: 'La respuesta del modelo llegó vacía o con una forma no reconocida.' };
    }

    return { ok: true, texto };
}

/* ── 5 · Interfaz ────────────────────────────────────────────────────────── */

/** Conversación en curso. Vive fuera del render para no perderse al cambiar de módulo. */
let conversacionIA = [];
let esperandoIA = false;

/** Preguntas sugeridas: cubren lo que el caso pregunta. */
const SUGERENCIAS_IA = [
    '¿Cómo va la empresa en 2025?',
    '¿Qué pasó con las ventas y la utilidad?',
    '¿Cómo se financian los activos?',
    '¿Qué razones están fuera de la referencia de industria?',
    '¿Por qué cayó la caja?',
    '¿El balance cuadra?'
];

/**
 * Módulo 10: asistente de IA.
 */
function renderAssistant(container) {
    const config = leerConfigIA();

    const div = createModuleHeader('10. Asistente de IA');
    container.appendChild(div);

    const intro = document.createElement('p');
    intro.className = 'nota-formato';
    intro.innerHTML = `Esta página simula conectar un modelo de IA con el aplicativo. En
        <strong>simulación local</strong> el asistente responde con las cifras que produce el motor, sin
        conexión y sin clave: sirve para ver el módulo funcionando. En <strong>conexión real</strong> la
        pregunta y el contexto financiero viajan al endpoint que elijas y se muestra la respuesta del modelo.`;
    div.appendChild(intro);

    const layout = document.createElement('div');
    layout.className = 'ia-layout';
    layout.innerHTML = `
        <aside class="ia-panel" aria-label="Conexión con el modelo">
            <h3>Conexión</h3>

            <div class="ia-modo" role="group" aria-label="Modo del asistente">
                <button type="button" class="ia-modo__opcion${config.proveedor === 'local' ? ' active' : ''}" data-modo="local">
                    Simulación local
                </button>
                <button type="button" class="ia-modo__opcion${config.proveedor !== 'local' ? ' active' : ''}" data-modo="real">
                    Conexión real
                </button>
            </div>

            <div class="form-group">
                <label for="ia-proveedor">Proveedor</label>
                <select id="ia-proveedor">
                    ${PROVEEDORES_IA.map(p => `<option value="${p.id}"${p.id === config.proveedor ? ' selected' : ''}>${esc(p.nombre)}</option>`).join('')}
                </select>
            </div>

            <div class="form-group">
                <label for="ia-modelo">Modelo</label>
                <input type="text" id="ia-modelo" value="${esc(config.modelo)}" placeholder="gpt-4o-mini" autocomplete="off" spellcheck="false">
            </div>

            <div class="form-group">
                <label for="ia-endpoint">Endpoint</label>
                <input type="text" id="ia-endpoint" value="${esc(config.endpoint)}" placeholder="https://…" autocomplete="off" spellcheck="false">
            </div>

            <div class="form-group">
                <label for="ia-clave">Clave de la API</label>
                <div class="ia-clave">
                    <input type="password" id="ia-clave" value="${esc(config.clave)}" placeholder="sk-…" autocomplete="off" spellcheck="false">
                    <button type="button" class="ia-clave__ver" id="ia-ver-clave" title="Mostrar u ocultar la clave" aria-label="Mostrar u ocultar la clave">👁</button>
                </div>
                <p class="nota-formato">La clave queda en este navegador (<code>localStorage</code>). No la guardes en una máquina compartida.</p>
            </div>

            <div class="form-group">
                <label for="ia-contexto">Contexto enviado</label>
                <select id="ia-contexto">
                    <option value="resumido"${config.contexto === 'resumido' ? ' selected' : ''}>Resumido — cifras clave</option>
                    <option value="completo"${config.contexto === 'completo' ? ' selected' : ''}>Completo — las 50 cuentas</option>
                </select>
            </div>

            <label class="ia-check">
                <input type="checkbox" id="ia-proxy"${config.proxy ? ' checked' : ''}>
                <span>Enviar por el proxy local (evita el bloqueo de CORS)</span>
            </label>

            <p class="ia-estado" id="ia-estado" role="status"></p>

            <div class="ia-panel__acciones">
                <button type="button" class="btn btn-primary" id="ia-validar">Validar configuración</button>
                <button type="button" class="btn btn-secondary" id="ia-limpiar">Limpiar conversación</button>
            </div>

            <p class="nota-formato" id="ia-ayuda">${esc(proveedorIA(config).ayuda)}</p>
        </aside>

        <section class="ia-chat" aria-label="Conversación con el asistente">
            <header class="ia-chat__head">
                <span class="ia-chat__titulo">Conversación</span>
                <span class="ia-chat__estado" id="ia-chat-estado"></span>
            </header>

            <div class="ia-transcript" id="ia-transcript"></div>

            <div class="ia-sugerencias" id="ia-sugerencias"></div>

            <form class="ia-composer" id="ia-composer">
                <label class="visually-hidden" for="ia-mensaje">Escribe la pregunta</label>
                <textarea id="ia-mensaje" rows="2" placeholder="Pregunta sobre el caso…  (Enter envía · Mayús+Enter salta de línea)"></textarea>
                <button type="submit" class="btn btn-primary" id="ia-enviar">Enviar</button>
            </form>
        </section>
    `;
    container.appendChild(layout);

    // ── Contexto que se envía ────────────────────────────────────────────
    const detalle = document.createElement('details');
    detalle.className = 'ia-contexto';
    const json = JSON.stringify(contextoIA(config.contexto), null, 2);
    detalle.innerHTML = `
        <summary class="guia__summary">
            <span class="guia__summary-title">Contexto que ve el modelo</span>
            <span class="guia__summary-hint">${json.length.toLocaleString(LOCALE_MONEDA)} caracteres</span>
        </summary>
        <div class="ia-contexto__cuerpo">
            <p class="nota-formato">Este es el JSON que se manda junto a la pregunta. Se arma con el motor en
                el momento de la consulta, así que refleja la captura vigente.</p>
            <div class="ia-contexto__acciones">
                <button type="button" class="btn btn-secondary" id="ia-copiar">Copiar JSON</button>
                <span class="ia-contexto__aviso" id="ia-copiar-aviso" role="status"></span>
            </div>
            <pre class="ia-json">${esc(json)}</pre>
        </div>
    `;
    container.appendChild(detalle);

    // ── Estado inicial ───────────────────────────────────────────────────
    pintarEstadoIA(config);
    pintarConversacionIA();

    // ── Conexión ─────────────────────────────────────────────────────────
    // Los campos del formulario viven en `layout` y en `detalle`, que son
    // hermanos del encabezado dentro de `container`: se buscan desde el
    // contenedor, no desde el encabezado.
    const selProveedor = container.querySelector('#ia-proveedor');
    const inModelo = container.querySelector('#ia-modelo');
    const inEndpoint = container.querySelector('#ia-endpoint');
    const inClave = container.querySelector('#ia-clave');
    const selContexto = container.querySelector('#ia-contexto');
    const chkProxy = container.querySelector('#ia-proxy');
    const estado = container.querySelector('#ia-estado');
    const ayuda = container.querySelector('#ia-ayuda');

    /** Configuración que hay en pantalla ahora mismo. */
    function configActual() {
        return {
            proveedor: selProveedor.value,
            modelo: inModelo.value.trim(),
            endpoint: inEndpoint.value.trim(),
            clave: inClave.value,
            proxy: chkProxy.checked,
            contexto: selContexto.value
        };
    }

    /** Guarda y vuelve a pintar el estado. */
    function persistir() {
        const cfg = configActual();
        guardarConfigIA(cfg);
        pintarEstadoIA(cfg);
        ayuda.textContent = proveedorIA(cfg).ayuda;
        return cfg;
    }

    container.querySelectorAll('[data-modo]').forEach(boton => {
        boton.addEventListener('click', () => {
            const modo = boton.dataset.modo;
            if (modo === 'local') {
                selProveedor.value = 'local';
            } else if (selProveedor.value === 'local') {
                selProveedor.value = 'openai';
                const proveedor = proveedorIA({ proveedor: 'openai' });
                inModelo.value = proveedor.modelo;
                inEndpoint.value = proveedor.endpoint;
            }
            persistir();
            pintarConversacionIA();
        });
    });

    selProveedor.addEventListener('change', () => {
        const proveedor = proveedorIA({ proveedor: selProveedor.value });
        if (proveedor.id !== 'local') {
            if (!inEndpoint.value.trim()) inEndpoint.value = proveedor.endpoint;
            if (!inModelo.value.trim()) inModelo.value = proveedor.modelo;
        }
        persistir();
    });

    [inModelo, inEndpoint, inClave].forEach(campo => {
        campo.addEventListener('change', persistir);
    });
    selContexto.addEventListener('change', () => {
        persistir();
        actualizarVistaContexto(selContexto.value);
    });
    chkProxy.addEventListener('change', persistir);

    container.querySelector('#ia-ver-clave').addEventListener('click', () => {
        const visible = inClave.type === 'text';
        inClave.type = visible ? 'password' : 'text';
        container.querySelector('#ia-ver-clave').setAttribute('aria-pressed', String(!visible));
    });

    container.querySelector('#ia-validar').addEventListener('click', () => {
        const cfg = persistir();
        const resultado = validarConfigIA(cfg);
        estado.className = `ia-estado ${resultado.ok ? 'ia-estado--ok' : 'ia-estado--error'}`;
        estado.textContent = resultado.mensaje;
    });

    container.querySelector('#ia-limpiar').addEventListener('click', () => {
        conversacionIA = [];
        pintarConversacionIA();
    });

    container.querySelector('#ia-copiar').addEventListener('click', () => {
        const aviso = container.querySelector('#ia-copiar-aviso');
        const texto = container.querySelector('.ia-json').textContent;
        copiarTexto(texto).then(() => {
            aviso.textContent = 'Contexto copiado al portapapeles.';
            setTimeout(() => { aviso.textContent = ''; }, 2500);
        }).catch(() => {
            aviso.textContent = 'El navegador no dejó copiar: selecciona el texto a mano.';
        });
    });

    // ── Conversación ─────────────────────────────────────────────────────
    const form = container.querySelector('#ia-composer');
    const area = container.querySelector('#ia-mensaje');
    const enviar = container.querySelector('#ia-enviar');

    form.addEventListener('submit', evento => {
        evento.preventDefault();
        const pregunta = area.value.trim();
        if (!pregunta || esperandoIA) return;
        area.value = '';
        enviarPreguntaIA(pregunta);
    });

    area.addEventListener('keydown', evento => {
        if (evento.key === 'Enter' && !evento.shiftKey) {
            evento.preventDefault();
            form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true }));
        }
    });

    // Sugerencias
    const sugerencias = container.querySelector('#ia-sugerencias');
    SUGERENCIAS_IA.forEach(pregunta => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'ia-chip';
        chip.textContent = pregunta;
        chip.addEventListener('click', () => {
            if (esperandoIA) return;
            enviarPreguntaIA(pregunta);
        });
        sugerencias.appendChild(chip);
    });
}

/**
 * Pinta el estado de la conexión en el panel y en la cabecera del chat.
 */
function pintarEstadoIA(config) {
    const panel = document.getElementById('ia-estado');
    const cabecera = document.getElementById('ia-chat-estado');
    const proveedor = proveedorIA(config);

    if (config.proveedor === 'local') {
        if (panel) {
            panel.className = 'ia-estado ia-estado--ok';
            panel.textContent = 'Simulación local: el asistente responde con las cifras del aplicativo.';
        }
        if (cabecera) {
            cabecera.innerHTML = '<span class="status-dot status-favorable"></span>Simulación local';
        }
        return;
    }

    const resultado = validarConfigIA(config);
    if (panel) {
        panel.className = `ia-estado ${resultado.ok ? 'ia-estado--ok' : 'ia-estado--warning'}`;
        panel.textContent = resultado.mensaje;
    }
    if (cabecera) {
        cabecera.innerHTML = `<span class="status-dot ${resultado.ok ? 'status-neutral' : 'status-nodata'}"></span>${esc(proveedor.nombre)}`;
    }
}

/** Vuelve a pintar el JSON del contexto con el nivel elegido. */
function actualizarVistaContexto(nivel) {
    const bloque = document.querySelector('.ia-json');
    if (!bloque) return;
    const json = JSON.stringify(contextoIA(nivel), null, 2);
    bloque.textContent = json;
    const resumen = document.querySelector('.ia-contexto .guia__summary-hint');
    if (resumen) resumen.textContent = json.length.toLocaleString(LOCALE_MONEDA) + ' caracteres';
}

/**
 * Pinta la conversación.
 * Las respuestas del asistente traen bloques: resumen, puntos y cifras.
 */
function pintarConversacionIA() {
    const transcript = document.getElementById('ia-transcript');
    if (!transcript) return;

    transcript.textContent = '';

    if (conversacionIA.length === 0) {
        const vacio = document.createElement('div');
        vacio.className = 'ia-vacio';
        vacio.innerHTML = `
            <p class="ia-vacio__titulo">Preguntas al caso, con las cifras del aplicativo</p>
            <p class="ia-vacio__texto">El asistente lee el mismo motor que el resto de los módulos: si la
                captura cambia, sus respuestas cambian con ella. Puedes preguntarle por las ventas, la
                utilidad, el balance, las razones, el flujo de efectivo, la deuda, los impuestos o la acción.</p>
        `;
        transcript.appendChild(vacio);
    }

    conversacionIA.forEach(mensaje => {
        const bloque = document.createElement('article');
        bloque.className = `ia-msj ia-msj--${mensaje.rol}`;

        const etiqueta = document.createElement('span');
        etiqueta.className = 'ia-msj__rol';
        etiqueta.textContent = mensaje.rol === 'usuario' ? 'Tú' : (mensaje.fuente || 'Asistente');
        bloque.appendChild(etiqueta);

        if (mensaje.rol === 'usuario') {
            const texto = document.createElement('p');
            texto.className = 'ia-msj__texto';
            texto.textContent = mensaje.texto;
            bloque.appendChild(texto);
        } else if (mensaje.bloques) {
            mensaje.bloques.forEach(bloqueTexto => {
                if (bloqueTexto.tipo === 'titulo') {
                    const titulo = document.createElement('h4');
                    titulo.className = 'ia-msj__titulo';
                    titulo.textContent = bloqueTexto.texto;
                    bloque.appendChild(titulo);
                } else if (bloqueTexto.tipo === 'puntos') {
                    const lista = document.createElement('ul');
                    lista.className = 'ia-msj__lista';
                    bloqueTexto.items.forEach(item => {
                        const li = document.createElement('li');
                        li.textContent = item;
                        lista.appendChild(li);
                    });
                    bloque.appendChild(lista);
                } else if (bloqueTexto.tipo === 'cifras') {
                    const tabla = document.createElement('div');
                    tabla.className = 'table-responsive ia-msj__cifras';
                    const filas = bloqueTexto.filas
                        .map(fila => `<tr><td>${esc(fila.etiqueta)}</td><td>${esc(fila.valor)}</td></tr>`)
                        .join('');
                    tabla.innerHTML = `<table><thead><tr><th>Concepto</th><th>Valor</th></tr></thead><tbody>${filas}</tbody></table>`;
                    bloque.appendChild(tabla);
                } else if (bloqueTexto.tipo === 'modulo') {
                    const boton = document.createElement('button');
                    boton.type = 'button';
                    boton.className = 'btn btn-secondary btn-ir-modulo';
                    boton.textContent = `Ver ${NOMBRE_MODULOS[bloqueTexto.clave] || bloqueTexto.clave}`;
                    boton.addEventListener('click', () => loadModule(bloqueTexto.clave));
                    bloque.appendChild(boton);
                } else {
                    const parrafo = document.createElement('p');
                    parrafo.className = 'ia-msj__texto';
                    parrafo.textContent = bloqueTexto.texto;
                    bloque.appendChild(parrafo);
                }
            });
        } else {
            const texto = document.createElement('p');
            texto.className = 'ia-msj__texto';
            texto.textContent = mensaje.texto;
            bloque.appendChild(texto);
        }

        transcript.appendChild(bloque);
    });

    if (esperandoIA) {
        const pensando = document.createElement('div');
        pensando.className = 'ia-msj ia-msj--ia ia-esperando';
        pensando.innerHTML = '<span class="ia-msj__rol">Asistente</span><span class="ia-puntos"><i></i><i></i><i></i></span>';
        transcript.appendChild(pensando);
    }

    transcript.scrollTop = transcript.scrollHeight;
}

/**
 * Envía una pregunta: al motor local o al endpoint, según el modo.
 */
async function enviarPreguntaIA(pregunta) {
    const config = leerConfigIA();
    const transcript = document.getElementById('ia-transcript');

    conversacionIA.push({ rol: 'usuario', texto: pregunta });
    esperandoIA = true;
    pintarConversacionIA();

    const enviar = document.getElementById('ia-enviar');
    if (enviar) enviar.disabled = true;

    try {
        if (config.proveedor === 'local') {
            const respuesta = consultaLocalIA(pregunta);
            conversacionIA.push({
                rol: 'ia',
                fuente: 'Simulación local',
                bloques: bloquesRespuestaIA(respuesta)
            });
        } else {
            const resultado = await consultarIA(pregunta, config);
            if (resultado.ok) {
                conversacionIA.push({
                    rol: 'ia',
                    fuente: proveedorIA(config).nombre,
                    texto: resultado.texto
                });
            } else {
                conversacionIA.push({
                    rol: 'ia',
                    fuente: 'Error de conexión',
                    texto: resultado.error,
                    error: true
                });
            }
        }
    } catch (error) {
        conversacionIA.push({
            rol: 'ia',
            fuente: 'Error',
            texto: 'No se pudo completar la consulta: ' + (error && error.message ? error.message : 'error inesperado'),
            error: true
        });
    } finally {
        esperandoIA = false;
        if (enviar) enviar.disabled = false;
        pintarConversacionIA();
    }
}

/**
 * Convierte la respuesta del motor local en los bloques que pinta la
 * conversación.
 */
function bloquesRespuestaIA(respuesta) {
    const bloques = [];

    if (respuesta.titulo) {
        bloques.push({ tipo: 'titulo', texto: respuesta.titulo });
    }
    if (respuesta.resumen) {
        bloques.push({ tipo: 'texto', texto: respuesta.resumen });
    }
    if (respuesta.puntos && respuesta.puntos.length) {
        bloques.push({ tipo: 'puntos', items: respuesta.puntos });
    }
    if (respuesta.cifras && respuesta.cifras.length) {
        bloques.push({ tipo: 'cifras', filas: respuesta.cifras });
    }
    if (respuesta.modulo) {
        bloques.push({ tipo: 'modulo', clave: respuesta.modulo });
    }
    return bloques;
}

/**
 * Copia un texto al portapapeles.
 * El portapapeles del navegador exige un contexto seguro: si falla, el
 * aviso le dice al usuario que lo haga a mano.
 */
function copiarTexto(texto) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(texto);
    }
    return new Promise((resolve, reject) => {
        try {
            const area = document.createElement('textarea');
            area.value = texto;
            area.style.position = 'fixed';
            area.style.opacity = '0';
            document.body.appendChild(area);
            area.select();
            const ok = document.execCommand('copy');
            document.body.removeChild(area);
            if (ok) resolve();
            else reject(new Error('sin permiso de copiado'));
        } catch (e) {
            reject(e);
        }
    });
}
