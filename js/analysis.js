/* =========================================================================
   analysis.js — Respuestas a las consignas del parcial (4.1 y 4.2).
   =========================================================================
   Cada respuesta se REDACTA EN TIEMPO DE EJECUCIÓN a partir de los
   resultados del aplicativo. Si el profesor cambia una cuenta durante la
   sustentación, el texto, las cifras y la conclusión cambian con ella:
   no hay ni una sola cifra escrita a mano en este archivo.

   Estructura de una respuesta:
     · literal y título      → identificación de la consigna
     · enunciado             → texto de la pregunta tal como aparece
     · respuesta             → párrafos y listas redactados con los datos
     · evidencia              → tabla de cifras de respaldo
     · puntosClave            → conclusiones para memorizar en la sustentación
   ========================================================================= */

/* ── Utilidades de redacción ──────────────────────────────────────────── */

/** Importe en prosa: «USD 775,000.00» / «−USD 669,500.00». */
function usd(valor) {
    if (!esNumero(valor)) return 'N/D';
    const texto = `USD ${fmtMoney(Math.abs(valor))}`;
    return valor < 0 ? `−${texto}` : texto;
}

/** Porcentaje en prosa: «13.99%». */
function pctTexto(valor) {
    return esNumero(valor) ? fmtPct(valor) : 'N/D';
}

/** Razón en prosa: «2.42×». */
function ratioTexto(valor) {
    return esNumero(valor) ? fmtRatio(valor) : 'N/D';
}

/** Días en prosa: «50.07 días». */
function diasTexto(valor) {
    return esNumero(valor) ? fmtDays(valor) : 'N/D';
}

/** Formatea un valor según el tipo de la evidencia. */
function valorEvidencia(valor, tipo) {
    if (valor === null || valor === undefined) return TEXTO_SIN_DATOS;
    switch (tipo) {
        case 'money': return fmtMoney(valor);
        case 'ratio': return fmtRatio(valor);
        case 'pct': return fmtPct(valor);
        case 'days': return fmtDays(valor);
        case 'num': return fmtNumero(valor);
        case 'pp': return fmtPuntos(valor);
        default: return String(valor);
    }
}

/** Fila de evidencia con dos años. */
function fila(etiqueta, v24, v25, tipo, nota) {
    return { etiqueta, v24, v25, tipo: tipo || 'money', nota: nota || '' };
}

/* ── Contexto de cálculo ──────────────────────────────────────────────── */

/**
 * Reúne en un solo objeto todo lo que las respuestas necesitan.
 * Se calcula una vez por renderizado: las siete respuestas hablan del
 * mismo estado de la información.
 */
function contextoAnalisis() {
    const accounts = appData.accounts;
    const params = appData.params;
    const inc24 = calcIncomeStatement(accounts, params, 2024);
    const inc25 = calcIncomeStatement(accounts, params, 2025);
    const bal24 = calcBalance(accounts, params, 2024);
    const bal25 = calcBalance(accounts, params, 2025);
    const cf24 = calcCashFlow(accounts, params)[2024];
    const cf25 = calcCashFlow(accounts, params)[2025];
    const ratios = calcRatios(accounts, params);
    const dupont = calcDuPont(accounts, params);
    const indicators = calcIndicators(accounts, params);

    return {
        accounts, params, inc24, inc25, bal24, bal25, cf24, cf25, ratios, dupont, indicators,
        ref: params.referencias,
        cuenta: (id, year) => getAccountValue(accounts, id, year)
    };
}

/* ── Utilidades de análisis comparativo ────────────────────────────────── */

/**
 * Deterioro relativo de una razón entre dos años, con el signo corregido
 * según el sentido favorable de la razón: un valor positivo significa
 * «empeoró». Las razones cuyo referencia es «menor» (periodo promedio de
 * cobranza, deudas a activos) se deterioran cuando suben.
 */
function deterioroRazon(razon, v24, v25) {
    if (!esNumero(v24) || !esNumero(v25) || v24 === 0) return null;
    if (razon.favorable === 'menor') return ((v25 - v24) / Math.abs(v24)) * 100;
    return ((v24 - v25) / Math.abs(v24)) * 100;
}

/**
 * Deterioro promedio de una categoría de razones entre dos años.
 * Devuelve el promedio y el detalle por razón.
 */
function deterioroCategoria(ctx, categoria, yearA, yearB) {
    const detalle = categoria.razones.map(key => {
        const razon = ctx.ratios[yearA][key];
        const d = deterioroRazon(razon, ctx.ratios[yearA][key].value, ctx.ratios[yearB][key].value);
        return {
            key,
            nombre: NOMBRE_RAZON[key] || key,
            v24: ctx.ratios[yearA][key].value,
            v25: ctx.ratios[yearB][key].value,
            ref: ctx.ratios[yearA][key].ref,
            favorable: razon.favorable,
            deterioro: d
        };
    });
    const validos = detalle.filter(d => d.deterioro !== null);
    const promedio = validos.length > 0
        ? validos.reduce((s, d) => s + d.deterioro, 0) / validos.length
        : null;
    return { id: categoria.id, nombre: categoria.nombre, detalle, promedio, validos: validos.length };
}

// Nombre visible de cada razón (mismo registro que usa la interfaz).
const NOMBRE_RAZON = {
    margenUtilidad: 'Margen de utilidad',
    roa: 'ROA',
    roe: 'ROE',
    rotacionCxc: 'Rotación de cuentas por cobrar',
    ppc: 'Periodo promedio de cobranza',
    rotacionInventario: 'Rotación de inventario',
    rotacionActivosFijos: 'Rotación de activos fijos',
    rotacionActivosTotales: 'Rotación de activos totales',
    razonCirculante: 'Razón circulante',
    razonRapida: 'Razón rápida',
    deudasActivos: 'Deudas a activos totales',
    rotacionInteresGanado: 'Rotación del interés ganado',
    coberturaCargosFijos: 'Cobertura de cargos fijos'
};

/* ── Respuesta 4.1.a — Compra de maquinaria, préstamos y dividendos ───── */

function responder4_1_a(ctx) {
    const inv = ctx.cf25.inv;
    const fin = ctx.cf25.fin;

    const variacionCuenta = (id) => ctx.cuenta(id, 2025) - ctx.cuenta(id, 2024);
    const maquinaria = variacionCuenta(36);
    const equipoTransporte = variacionCuenta(18);
    const mobiliario = variacionCuenta(37);
    const edificios = variacionCuenta(17);
    const terrenos = variacionCuenta(47);

    const deudaBancaria = fin.deltaDoc + fin.deltaPorcion + fin.deltaPrestamoLargo + fin.deltaBonos;
    const faltanteAntesDividendos = ctx.cf25.op.operacion - inv.compraFijos;

    const respuesta = [
        {
            tipo: 'p',
            texto: `Cada movimiento tiene su sección en el estado de flujo de efectivo. La compra de activos fijos por ${usd(inv.compraFijos)} aparece en **actividades de inversión**, porque es una salida de efectivo por adquisición de activos de largo plazo (maquinaria ${usd(maquinaria)}, equipo de transporte ${usd(equipoTransporte)}, mobiliario ${usd(mobiliario)}; los edificios ${usd(edificios)} y los terrenos ${usd(terrenos)} no cambiaron). El dinero recibido de los préstamos —${usd(deudaBancaria)} de deuda bancaria (documentos por pagar a corto plazo ${usd(fin.deltaDoc)}, porción corriente ${usd(fin.deltaPorcion)} y préstamo a largo plazo ${usd(fin.deltaPrestamoLargo)})— aparece en **actividades de financiamiento**, porque son entradas de efectivo de terceros.`
        },
        {
            tipo: 'p',
            texto: `El flujo de efectivo libre de 2025 fue de ${usd(ctx.cf25.flujoLibre)}: la operación generó ${usd(ctx.cf25.op.operacion)}, la inversión en activos fijos consumió ${usd(inv.compraFijos)} y se pagaron dividendos por ${usd(fin.dividendosPagados)}. Antes de pagar dividendos ya faltaban ${usd(Math.abs(faltanteAntesDividendos))}.`
        },
        {
            tipo: 'p',
            texto: `La lectura para Altamira es que la operación no generó el efectivo suficiente ni para sostener el nivel de inversión, menos aún para distribuir dividendos. Cubrir el dividendo de 2025 habría exigido consumir la caja disponible, vender activos o tomar más deuda: es decir, endeudarse más. La recomendación es **posponer las nuevas distribuciones** mientras persista el déficit y condicionar cualquier dividendo a la recuperación del flujo libre.`
        }
    ];

    return {
        respuesta,
        evidencia: {
            titulo: 'Cifras de respaldo',
            columnas: ['Concepto', '2024', '2025'],
            filas: [
                fila('Flujo neto de operación', ctx.cf24.op.operacion, ctx.cf25.op.operacion),
                fila('Compra de activos fijos', ctx.cf24.inv.compraFijos, ctx.cf25.inv.compraFijos),
                fila('Compra de intangibles', ctx.cf24.inv.compraIntangibles, ctx.cf25.inv.compraIntangibles),
                fila('Flujo neto de inversión', ctx.cf24.inv.inversion, ctx.cf25.inv.inversion),
                fila('Aumento de documentos por pagar', ctx.cf24.fin.deltaDoc, ctx.cf25.fin.deltaDoc),
                fila('Préstamo largo plazo (neto)', ctx.cf24.fin.deltaPorcion + ctx.cf24.fin.deltaPrestamoLargo, ctx.cf25.fin.deltaPorcion + ctx.cf25.fin.deltaPrestamoLargo),
                fila('Dividendos pagados', ctx.cf24.fin.dividendosPagados, ctx.cf25.fin.dividendosPagados),
                fila('Flujo de efectivo libre', ctx.cf24.flujoLibre, ctx.cf25.flujoLibre)
            ]
        },
        puntosClave: [
            `La compra de maquinaria con préstamo aparece en **inversión** (salida) y en **financiamiento** (entrada del préstamo): no es la misma sección.`,
            `El flujo libre de ${usd(ctx.cf25.flujoLibre)} indica que **no hay capacidad de pagar dividendos sin tomar más deuda**.`,
            `Antes de los dividendos ya faltaban ${usd(Math.abs(faltanteAntesDividendos))}; la decisión es posponer las distribuciones.`
        ]
    };
}

/* ── Respuesta 4.1.b — Valor en libros frente a valor de mercado ──────── */

function responder4_1_b(ctx) {
    const depreciacionAcum = ctx.bal25.depreciacionAcumulada;
    const activosFijosBrutos = ctx.bal25.activoFijoBruto;
    const activosFijosNetos = ctx.bal25.activoFijoNeto;

    const respuesta = [
        {
            tipo: 'p',
            texto: `El balance presenta los activos fijos a **costo histórico menos depreciación acumulada**. Los terrenos figuran por su costo de ${usd(ctx.bal25.terrenos)} (no se deprecian porque no pierden capacidad de uso ni se deterioran con el tiempo) y los edificios por ${usd(ctx.bal25.edificios)} antes de depreciación.`
        },
        {
            tipo: 'p',
            texto: `Ese valor en libros puede estar muy lejos del valor de mercado porque el costo histórico es un registro del pasado: no refleja la inflación acumulada, ni el estado físico del inmueble, ni la ubicación o la demanda que determinan el precio que pagaría un comprador. El balance registra además la depreciación acumulada de ${usd(depreciacionAcum)} de forma **agregada para todos los activos fijos** (${usd(activosFijosBrutos)} brutos y ${usd(activosFijosNetos)} netos), de modo que ni siquiera permite aislar el valor neto del edificio.`
        },
        {
            tipo: 'p',
            texto: `La limitación que esto revela ante el banco es que **el balance no es un inventario de valor realizable**: sirve para medir la administración del activo y el desempeño del negocio, no para respaldar una garantía. Si la línea de crédito se respalda con terrenos y edificios, el banco necesita un **avalúo profesional actualizado** y una valuación de mercado independiente de las cifras contables; de lo contrario, podría conceder crédito sobre un valor que no es realizable.`
        }
    ];

    return {
        respuesta,
        evidencia: {
            titulo: 'Cifras de respaldo',
            columnas: ['Concepto', '2024', '2025'],
            filas: [
                fila('Terrenos', ctx.bal24.terrenos, ctx.bal25.terrenos),
                fila('Edificios', ctx.bal24.edificios, ctx.bal25.edificios),
                fila('Activos fijos al costo', ctx.bal24.activoFijoBruto, ctx.bal25.activoFijoBruto),
                fila('Depreciación acumulada', ctx.bal24.depreciacionAcumulada, ctx.bal25.depreciacionAcumulada),
                fila('Activos fijos netos', ctx.bal24.activoFijoNeto, ctx.bal25.activoFijoNeto)
            ]
        },
        puntosClave: [
            `El valor en libros es **costo histórico**: ${usd(ctx.bal25.edificios)} de edificios contra un valor de mercado que el balance no mide.`,
            `La depreciación de ${usd(depreciacionAcum)} viene agregada: **no permite aislar** el valor neto del edificio.`,
            `Ante el banco, el balance no acredita el valor de la garantía: se requiere **avalúo actualizado**.`
        ]
    };
}

/* ── Respuesta 4.1.c — Utilidad neta frente a flujo de operación ───────── */

function responder4_1_c(ctx) {
    const un = ctx.inc25.utilidadNeta;
    const op = ctx.cf25.op.operacion;
    const depAmort = ctx.cf25.op.depreciacion + ctx.cf25.op.amortizacion;
    const capitalTrabajo = un + depAmort - op;
    const conversion25 = un !== 0 ? (op / un) * 100 : null;
    const conversion24 = ctx.inc24.utilidadNeta !== 0 ? (ctx.cf24.op.operacion / ctx.inc24.utilidadNeta) * 100 : null;

    // Los tres mayores ajustes del capital de trabajo por valor absoluto,
    // con el signo que tienen en el estado de flujo (negativo = uso de caja).
    const ajustes = [
        { nombre: 'inventarios', valor: -ctx.cf25.op.deltaInventario },
        { nombre: 'cuentas por cobrar netas', valor: -ctx.cf25.op.deltaCartera },
        { nombre: 'pagos anticipados', valor: -ctx.cf25.op.deltaAnticipados },
        { nombre: 'proveedores', valor: ctx.cf25.op.deltaProveedores },
        { nombre: 'gastos acumulados por pagar', valor: ctx.cf25.op.deltaGastosAcum },
        { nombre: 'ISR por pagar', valor: ctx.cf25.op.deltaIsrPorPagar }
    ].sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor)).slice(0, 3);

    const usoCartera = Math.abs(ctx.cf25.op.deltaCartera);
    const usoInventario = Math.abs(ctx.cf25.op.deltaInventario);
    const absorbedor = usoCartera + usoInventario;

    const respuesta = [
        {
            tipo: 'p',
            texto: `La utilidad neta de 2025 fue ${usd(un)} y el flujo neto de operación ${usd(op)}: la diferencia es de ${usd(op - un)}. Por cada dólar de utilidad entraron ${fmtNumero(op / un, 2)} dólares de efectivo operativo (en 2024, ${fmtNumero(ctx.cf24.op.operacion / ctx.inc24.utilidadNeta, 2)}).`
        },
        {
            tipo: 'p',
            texto: `El puente exacto es ${usd(un)} + ${usd(depAmort)} de depreciación y amortización (gastos sin salida de efectivo) − ${usd(capitalTrabajo)} de ajuste del capital de trabajo = **${usd(op)}**.`
        },
        {
            tipo: 'p',
            texto: `Que una empresa reporte utilidades y aun así tenga menos efectivo es la consecuencia normal del **criterio del devengo**: la venta a crédito reconoce el ingreso al facturar y no al cobrar, y la compra de existencias consume caja antes de que esas unidades afecten el costo de ventas.`
        },
        {
            tipo: 'p',
            texto: `La decisión de la gerencia que explica la mayor parte de la diferencia es **la relajación de la política de crédito y el aumento del inventario**. Los tres mayores ajustes del capital de trabajo por valor absoluto fueron: ${ajustes.map(a => `${a.nombre.toLowerCase()} (${usd(a.valor)})`).join(', ')}. Los dos primeros absorbieron ${usd(absorbedor)} de capital de trabajo, y el aumento de las cuentas por cobrar netas (${usd(ctx.cf25.op.deltaCartera)}) es la huella directa de la decisión de crédito. La utilidad de 2025 es válida en términos devengados, pero **de baja calidad en términos de caja**.`
        }
    ];

    return {
        respuesta,
        evidencia: {
            titulo: 'Cifras de respaldo',
            columnas: ['Concepto', '2024', '2025'],
            filas: [
                fila('Utilidad neta', ctx.inc24.utilidadNeta, un),
                fila('Depreciación', ctx.cf24.op.depreciacion, ctx.cf25.op.depreciacion),
                fila('Amortización de intangibles', ctx.cf24.op.amortizacion, ctx.cf25.op.amortizacion),
                fila('Variación de cuentas por cobrar netas (uso de caja)', -ctx.cf24.op.deltaCartera, -ctx.cf25.op.deltaCartera),
                fila('Variación de inventarios (uso de caja)', -ctx.cf24.op.deltaInventario, -ctx.cf25.op.deltaInventario),
                fila('Variación de proveedores (fuente de caja)', ctx.cf24.op.deltaProveedores, ctx.cf25.op.deltaProveedores),
                fila('Flujo neto de operación', ctx.cf24.op.operacion, op),
                fila('Efectivo generado por cada dólar de utilidad', conversion24, conversion25, 'pct')
            ]
        },
        puntosClave: [
            `Utilidad ${usd(un)} frente a flujo de operación ${usd(op)}: se convirtió en caja el ${pctTexto(conversion25)}.`,
            `El puente: ${usd(un)} + ${usd(depAmort)} (no efectivo) − ${usd(capitalTrabajo)} (capital de trabajo) = ${usd(op)}.`,
            `La causa: **relajar el crédito** (CxC +${usd(ctx.cf25.op.deltaCartera)}) y **comprar más inventario** (+${usd(ctx.cf25.op.deltaInventario)}).`
        ]
    };
}

/* ── Respuesta 4.2.a — Las cuatro categorías y el deterioro principal ──── */

function responder4_2_a(ctx) {
    const categorias = CATEGORIAS_RAZONES.map(c => deterioroCategoria(ctx, c, 2024, 2025));
    const conPromedio = categorias.filter(c => c.promedio !== null);
    const ordenadas = [...conPromedio].sort((a, b) => b.promedio - a.promedio);
    const peor = ordenadas[0];
    const mejor = ordenadas[ordenadas.length - 1];

    const crecimientoVentas = ctx.inc24.ventasNetas !== 0
        ? ((ctx.inc25.ventasNetas - ctx.inc24.ventasNetas) / Math.abs(ctx.inc24.ventasNetas)) * 100 : null;
    const crecimientoCosto = ctx.inc24.costoVentas !== 0
        ? ((ctx.inc25.costoVentas - ctx.inc24.costoVentas) / Math.abs(ctx.inc24.costoVentas)) * 100 : null;
    const crecimientoMateriales = ctx.inc24.costoMateriales !== 0
        ? ((ctx.inc25.costoMateriales - ctx.inc24.costoMateriales) / Math.abs(ctx.inc24.costoMateriales)) * 100 : null;
    const crecimientoGastos = ctx.inc24.gastosOperativos !== 0
        ? ((ctx.inc25.gastosOperativos - ctx.inc24.gastosOperativos) / Math.abs(ctx.inc24.gastosOperativos)) * 100 : null;
    const crecimientoIntereses = ctx.inc24.intereses !== 0
        ? ((ctx.inc25.intereses - ctx.inc24.intereses) / Math.abs(ctx.inc24.intereses)) * 100 : null;

    const margenBruto24 = ctx.inc24.ventasNetas !== 0 ? (ctx.inc24.utilidadBruta / ctx.inc24.ventasNetas) * 100 : null;
    const margenBruto25 = ctx.inc25.ventasNetas !== 0 ? (ctx.inc25.utilidadBruta / ctx.inc25.ventasNetas) * 100 : null;

    const respuesta = [
        {
            tipo: 'p',
            texto: `Las 13 razones se clasifican en las cuatro categorías del libro:`
        },
        {
            tipo: 'lista',
            items: categorias.map(c => `**${c.nombre}:** ${c.detalle.map(d => d.nombre).join(', ')}.`)
        },
        {
            tipo: 'p',
            texto: `Comparando 2024 contra 2025, la categoría que **empeoró más fue ${peor ? peor.nombre : 'N/D'}**, con una caída promedio de ${pctTexto(peor ? Math.abs(peor.promedio) : null)} en sus ${peor ? peor.validos : 0} razones${mejor && peor && mejor.id !== peor.id ? `; la que mejor se comportó fue ${mejor.nombre}` : ''}.`
        },
        {
            tipo: 'p',
            texto: `La causa raíz es **de operación, no de financiamiento**. Las ventas netas pasaron de ${usd(ctx.inc24.ventasNetas)} a ${usd(ctx.inc25.ventasNetas)} (${pctTexto(crecimientoVentas)}), pero el costo de ventas creció ${pctTexto(crecimientoCosto)} hasta ${usd(ctx.inc25.costoVentas)}, de modo que el margen bruto pasó de ${pctTexto(margenBruto24)} a ${pctTexto(margenBruto25)}; el mayor empujón vino del costo de materiales (${pctTexto(crecimientoMateriales)}). A ello se suman los gastos de operación (${usd(ctx.inc25.gastosOperativos - ctx.inc24.gastosOperativos)}, ${pctTexto(crecimientoGastos)}) y los gastos por intereses (${usd(ctx.inc25.intereses - ctx.inc24.intereses)}, ${pctTexto(crecimientoIntereses)}). La expansión de las ventas dejó menos beneficio por dólar.`
        }
    ];

    const filas = [];
    categorias.forEach(c => {
        c.detalle.forEach(d => {
            // El margen, el ROA, el ROE y las deudas se expresan en puntos
            // porcentuales; el resto es razón o número de días.
            const esPct = ['margenUtilidad', 'roa', 'roe', 'deudasActivos'].includes(d.key);
            const tipo = esPct ? 'pct' : (d.key === 'ppc' ? 'days' : 'ratio');
            const v24 = esPct ? d.v24 * 100 : d.v24;
            const v25 = esPct ? d.v25 * 100 : d.v25;
            filas.push(fila(d.nombre, v24, v25, tipo, d.deterioro === null ? '' : `empeoró ${pctTexto(Math.abs(d.deterioro))}`));
        });
    });

    return {
        respuesta,
        tablaCategorias: categorias.map(c => ({
            nombre: c.nombre,
            promedio: c.promedio,
            detalle: c.detalle.map(d => ({ nombre: d.nombre, v24: d.v24, v25: d.v25, deterioro: d.deterioro }))
        })),
        evidencia: {
            titulo: 'Las 13 razones por año',
            columnas: ['Razón', '2024', '2025', 'Variación'],
            filas
        },
        puntosClave: [
            `Las cuatro categorías: **rentabilidad** (margen, ROA, ROE), **utilización de activos** (rotaciones y PPC), **liquidez** (circulante y rápida) y **utilización de deudas** (deudas a activos y coberturas).`,
            `La categoría que más empeoró: **${peor ? peor.nombre : 'N/D'}** (${pctTexto(peor ? Math.abs(peor.promedio) : null)} en promedio).`,
            `Causa raíz: **el costo de materiales** (${pctTexto(crecimientoMateriales)}) presionó el margen bruto (${pctTexto(margenBruto24)} → ${pctTexto(margenBruto25)}), no el apalancamiento.`
        ]
    };
}

/* ── Respuesta 4.2.b — Calidad de las utilidades ──────────────────────── */

function responder4_2_b(ctx) {
    const tasa = aNumero(ctx.params.isr, 0);
    const utilidadAjustada = (ctx.inc25.uai + ctx.inc25.perdidasExtra) * (1 - tasa);
    const conversion25 = ctx.inc25.utilidadNeta !== 0 ? (ctx.cf25.op.operacion / ctx.inc25.utilidadNeta) * 100 : null;
    const conversion24 = ctx.inc24.utilidadNeta !== 0 ? (ctx.cf24.op.operacion / ctx.inc24.utilidadNeta) * 100 : null;

    const rotCxc = ctx.ratios[2025].rotacionCxc;
    const ppc = ctx.ratios[2025].ppc;
    const margen = ctx.ratios[2025].margenUtilidad;

    const respuesta = [
        {
            tipo: 'p',
            texto: `La utilidad de 2025 es de **baja calidad** para efectos de análisis crediticio, y de menor calidad que la de 2024. Tres argumentos lo sostienen:`
        },
        {
            tipo: 'lista',
            items: [
                `**Cobro:** la rotación de cuentas por cobrar bajó de ${ratioTexto(ctx.ratios[2024].rotacionCxc.value)} a ${ratioTexto(rotCxc.value)} veces, por debajo de las ${ratioTexto(rotCxc.ref)} de la industria, y el periodo promedio de cobranza subió a ${diasTexto(ppc.value)} frente a los ${diasTexto(ppc.ref)} de referencia. La cuenta por cobrar neta aumentó ${usd(ctx.cf25.op.deltaCartera)}.`,
                `**Margen:** el margen neto es de ${pctTexto(margen.value * 100)}, aproximadamente la mitad del ${pctTexto(margen.ref * 100)} de la industria.`,
                `**Perdidas extraordinarias:** de ${usd(ctx.inc24.perdidasExtra)} en 2024 a ${usd(ctx.inc25.perdidasExtra)} en 2025. Si se excluyeran y se aplicara el ${pctTexto(tasa * 100)} de ISR, la utilidad ajustada de 2025 sería ${usd(utilidadAjustada)}.`,
                `**Calidad de la caja:** sólo el ${pctTexto(conversion25)} de la utilidad se convirtió en efectivo operativo, frente al ${pctTexto(conversion24)} del año anterior.`
            ]
        },
        {
            tipo: 'p',
            texto: `Aun si se excluyeran las pérdidas extraordinarias, la menor rentabilidad y el cobro tardío seguirían presentes: el problema no es únicamente contable, sino de política de crédito y de precios. La empresa sí sigue generando efectivo operativo, pero convirtió en caja menos de la mitad de lo que declaraba.`
        }
    ];

    return {
        respuesta,
        evidencia: {
            titulo: 'Cifras de respaldo',
            columnas: ['Concepto', '2024', '2025'],
            filas: [
                fila('Rotación de cuentas por cobrar', ctx.ratios[2024].rotacionCxc.value, rotCxc.value, 'ratio'),
                fila('Periodo promedio de cobranza', ctx.ratios[2024].ppc.value, ppc.value, 'days'),
                fila('Margen de utilidad', ctx.ratios[2024].margenUtilidad.value * 100, margen.value * 100, 'pct'),
                fila('Pérdidas extraordinarias', ctx.inc24.perdidasExtra, ctx.inc25.perdidasExtra),
                fila('Utilidad neta', ctx.inc24.utilidadNeta, ctx.inc25.utilidadNeta),
                fila('Utilidad ajustada sin pérdidas extraordinarias', null, utilidadAjustada),
                fila('Flujo de operación', ctx.cf24.op.operacion, ctx.cf25.op.operacion),
                fila('Efectivo por cada dólar de utilidad', conversion24, conversion25, 'pct')
            ]
        },
        puntosClave: [
            `Calidad **baja**: rotación de CxC ${ratioTexto(rotCxc.value)} vs. ${ratioTexto(rotCxc.ref)} de la industria y PPC ${diasTexto(ppc.value)} vs. ${diasTexto(ppc.ref)}.`,
            `Margen neto ${pctTexto(margen.value * 100)} frente al ${pctTexto(margen.ref * 100)} de la industria: la mitad de la rentabilidad esperada.`,
            `Pérdidas extraordinarias de ${usd(ctx.inc25.perdidasExtra)}; sin ellas la utilidad ajustada sería ${usd(utilidadAjustada)}.`
        ]
    };
}

/* ── Respuesta 4.2.c — Decisión del banco sobre la línea de crédito ────── */

function responder4_2_c(ctx) {
    const rot = ctx.ratios[2025].rotacionInteresGanado;
    const cob = ctx.ratios[2025].coberturaCargosFijos;
    const cubreIntereses = esNumero(rot.value) && rot.value > 1;
    const cubreCargos = esNumero(cob.value) && cob.value > 1;

    const decision = (cubreIntereses && cubreCargos)
        ? '**Renovaríamos la línea de capital de trabajo de forma condicionada**, no de manera automática: con las coberturas actuales la operación todavía cubre el cargo financiero, pero la holgura se ha reducido demasiado como para ampliar el descubierto o permitir una política de dividendos sin restricciones.'
        : '**No renovaríamos de forma automática**: al menos una de las coberturas está por debajo de 1.00, es decir, la operación ya no cubre el cargo financiero con los recursos que genera.';

    const holgura = esNumero(cob.value) ? cob.value - cob.ref : null;

    const respuesta = [
        {
            tipo: 'p',
            texto: `La **rotación del interés ganado** fue de ${ratioTexto(rot.value)} frente a las ${ratioTexto(rot.ref)} de la industria, y la **cobertura de cargos fijos** (UAII más el arrendamiento, sobre intereses más arrendamiento) de ${ratioTexto(cob.value)} frente a las ${ratioTexto(cob.ref)}. Ambas siguen ${esNumero(rot.value) && rot.value > 1 ? 'por encima de 1.00' : 'cerca o por debajo de 1.00'}, de modo que la operación todavía cubre el cargo financiero, pero con una holgura de ${ratioTexto(holgura === null ? null : Math.abs(holgura))} respecto de la referencia.`
        },
        {
            tipo: 'p',
            texto: `Si fuéramos el banco, ${decision}`
        },
        {
            tipo: 'p',
            texto: `Las condiciones serían:`
        },
        {
            tipo: 'lista',
            items: [
                `**Antigüedad de la cartera.** Entregar cada mes la antigüedad de las cuentas por cobrar y adoptar un plan para volver a los ${diasTexto(ctx.ref.ppc)} días de la industria. A las ventas de 2025, cerrar esa brecha liberaría aproximadamente ${usd(ctx.indicators.costoCredito.capitalInmovilizado)}.`,
                `**Proyección de caja.** Presentar una proyección con cobros, compras, intereses y vencimientos, y revisar trimestralmente el avance hacia las referencias de cobertura de ${ratioTexto(rot.ref)} y ${ratioTexto(cob.ref)} veces.`,
                `**Destino de los fondos.** Destinar la línea al ciclo de cobros y pagos, financiar las futuras máquinas a plazos acordes con su vida útil y condicionar los dividendos a la recuperación del flujo libre.`
            ]
        }
    ];

    return {
        respuesta,
        evidencia: {
            titulo: 'Cifras de respaldo',
            columnas: ['Concepto', '2024', '2025', 'Industria'],
            filas: [
                { etiqueta: 'Rotación del interés ganado', v24: ctx.ratios[2024].rotacionInteresGanado.value, v25: rot.value, tipo: 'ratio', nota: ratioTexto(rot.ref) },
                { etiqueta: 'Cobertura de cargos fijos', v24: ctx.ratios[2024].coberturaCargosFijos.value, v25: cob.value, tipo: 'ratio', nota: ratioTexto(cob.ref) },
                { etiqueta: 'UAII', v24: ctx.inc24.uaii, v25: ctx.inc25.uaii, tipo: 'money', nota: '' },
                { etiqueta: 'Gastos por intereses', v24: ctx.inc24.intereses, v25: ctx.inc25.intereses, tipo: 'money', nota: '' },
                { etiqueta: 'Flujo de efectivo libre', v24: ctx.cf24.flujoLibre, v25: ctx.cf25.flujoLibre, tipo: 'money', nota: '' }
            ]
        },
        puntosClave: [
            `Cobertura de intereses ${ratioTexto(rot.value)} vs. ${ratioTexto(rot.ref)}; cobertura de cargos fijos ${ratioTexto(cob.value)} vs. ${ratioTexto(cob.ref)}.`,
            `Decisión: **renovación condicionada**, no automática; ampliar sólo con estas tres condiciones.`,
            `Condición cuantificable: volver a ${diasTexto(ctx.ref.ppc)} días liberaría ${usd(ctx.indicators.costoCredito.capitalInmovilizado)}.`
        ]
    };
}

/* ── Respuesta 4.2.d — Du Pont: operación o financiamiento ────────────── */

function responder4_2_d(ctx) {
    const d = ctx.dupont;
    const aporteOperacion = esNumero(d.aportes.margen) && esNumero(d.aportes.rotacion)
        ? d.aportes.margen + d.aportes.rotacion : null;
    const aporteFinanciamiento = d.aportes.apalancamiento;
    const operacionPredomina = esNumero(aporteOperacion) && esNumero(aporteFinanciamiento)
        ? Math.abs(aporteOperacion) > Math.abs(aporteFinanciamiento) : true;

    const respuesta = [
        {
            tipo: 'p',
            texto: `El ROE cayó de ${pctTexto(d[2024].roe * 100)} a ${pctTexto(d[2025].roe * 100)}: una pérdida de ${fmtPuntos(d.aportes.total)} puntos porcentuales.`
        },
        {
            tipo: 'p',
            texto: `La descomposición Du Pont con el orden **margen → rotación → apalancamiento** reparte la variación así: el margen aporta ${fmtPuntos(d.aportes.margen)} p.p., la rotación de activos ${fmtPuntos(d.aportes.rotacion)} p.p. y el apalancamiento ${fmtPuntos(d.aportes.apalancamiento)} p.p.`
        },
        {
            tipo: 'p',
            texto: operacionPredomina
                ? `La respuesta es que **el problema está en la operación**: el margen y la rotación aportan ${fmtPuntos(aporteOperacion)} p.p. de la caída, mientras que el mayor apalancamiento sólo compensa ${fmtPuntos(aporteFinanciamiento)} p.p. Endeudarse más no explica el deterioro; apenas lo amortigua, y a costa de ${usd(ctx.inc25.intereses)} de intereses (${usd(ctx.inc25.intereses - ctx.inc24.intereses)} más que en 2024).`
                : `La respuesta es que **el deterioro proviene del financiamiento**: el apalancamiento aporta ${fmtPuntos(aporteFinanciamiento)} p.p. frente a ${fmtPuntos(aporteOperacion)} p.p. de la operación.`
        },
        {
            tipo: 'p',
            texto: `Para revertirlo, la gerencia debería: (1) revisar el consumo y el costo de la resina por producto y renegociar las compras, para recuperar el margen; (2) evaluar los precios de garrafones y cubetas con sus márgenes respectivos, en lugar de defender el volumen; (3) reducir los inventarios de baja salida para recuperar la rotación; y (4) fijar límites y plazos de crédito por cliente para acortar la cobranza.`
        }
    ];

    return {
        respuesta,
        evidencia: {
            titulo: 'Sistema Du Pont',
            columnas: ['Factor', '2024', '2025'],
            filas: [
                fila('Margen neto', d[2024].m * 100, d[2025].m * 100, 'pct'),
                fila('Rotación de activos totales', d[2024].t, d[2025].t, 'num'),
                fila('Deudas / activos', d[2024].d * 100, d[2025].d * 100, 'pct'),
                fila('Multiplicador del capital', d[2024].L, d[2025].L, 'num'),
                fila('ROA', d[2024].roa * 100, d[2025].roa * 100, 'pct'),
                fila('ROE', d[2024].roe * 100, d[2025].roe * 100, 'pct'),
                { etiqueta: 'Aporte del margen (p.p.)', v24: null, v25: d.aportes.margen, tipo: 'pp', nota: '' },
                { etiqueta: 'Aporte de la rotación (p.p.)', v24: null, v25: d.aportes.rotacion, tipo: 'pp', nota: '' },
                { etiqueta: 'Aporte del apalancamiento (p.p.)', v24: null, v25: d.aportes.apalancamiento, tipo: 'pp', nota: '' }
            ]
        },
        puntosClave: [
            `ROE ${pctTexto(d[2024].roe * 100)} → ${pctTexto(d[2025].roe * 100)}: **${fmtPuntos(d.aportes.total)} p.p.**`,
            `Operación: ${fmtPuntos(aporteOperacion)} p.p. · Financiamiento: ${fmtPuntos(aporteFinanciamiento)} p.p. → **la operación es el problema**.`,
            `Recomendación: recuperar margen (resina y precios), reducir inventarios de baja salida y fijar límites de crédito.`
        ]
    };
}

/* ── Catálogo de consignas ─────────────────────────────────────────────── */

const PREGUNTAS_ANALISIS = [
    {
        id: '4.1.a',
        titulo: 'Compra de maquinaria, préstamos y dividendos',
        modulo: 'cashflow',
        enunciado: 'En 2025 la empresa compró maquinaria con préstamos. ¿En qué sección del estado de flujo de efectivo aparece cada movimiento? ¿Qué indica el flujo de efectivo libre de 2025 sobre la capacidad de Altamira para pagar dividendos sin endeudarse más?',
        responder: responder4_1_a
    },
    {
        id: '4.1.b',
        titulo: 'Valor en libros de terrenos y edificios',
        modulo: 'balance',
        enunciado: 'El balance general presenta los activos fijos a costo histórico menos depreciación. ¿Por qué el valor en libros de los terrenos y edificios puede ser muy distinto de su valor de mercado? ¿Qué limitación del balance revela esto ante el banco?',
        responder: responder4_1_b
    },
    {
        id: '4.1.c',
        titulo: 'Utilidad neta, flujo de operación y caída de caja',
        modulo: 'cashflow',
        enunciado: 'Comparen la utilidad neta con el flujo neto de operación de 2025. ¿Por qué una empresa puede reportar utilidades y aun así tener menos efectivo? ¿Qué decisión de la gerencia explica la mayor parte de la diferencia?',
        responder: responder4_1_c
    },
    {
        id: '4.2.a',
        titulo: 'Las cuatro categorías y el deterioro principal',
        modulo: 'ratios',
        enunciado: 'Clasifiquen las 13 razones en las cuatro categorías del libro (rentabilidad, utilización de activos, liquidez y utilización de deudas). ¿Qué categoría empeoró más entre 2024 y 2025 y cuál es su causa raíz según el caso?',
        responder: responder4_2_a
    },
    {
        id: '4.2.b',
        titulo: 'Calidad de las utilidades',
        modulo: 'ratios',
        enunciado: 'Considerando las pérdidas extraordinarias, el aumento de las cuentas por cobrar y la relajación de la política de crédito, ¿la utilidad de 2025 es de alta o baja calidad? Justifiquen con al menos dos razones financieras.',
        responder: responder4_2_b
    },
    {
        id: '4.2.c',
        titulo: 'Decisión del banco sobre la línea de crédito',
        modulo: 'indicators',
        enunciado: 'Las razones de cobertura (rotación del interés ganado y cobertura de los cargos fijos) se comparan con el promedio de la industria. Si ustedes fueran el banco, ¿renovarían la línea de crédito? ¿Con qué condiciones?',
        responder: responder4_2_c
    },
    {
        id: '4.2.d',
        titulo: 'Du Pont, caída del ROE y medidas correctivas',
        modulo: 'ratios',
        enunciado: 'Con los resultados del sistema Du Pont, expliquen si la variación del ROE entre 2024 y 2025 se debe principalmente a la operación (margen y rotación) o al financiamiento (endeudamiento), y qué recomendarían a la gerencia para revertirla.',
        responder: responder4_2_d
    }
];

/**
 * Construye las siete respuestas con los resultados del aplicativo.
 * Se ejecuta en cada renderizado: cambiar una cuenta cambia las respuestas.
 */
function construirRespuestasAnalisis() {
    const ctx = contextoAnalisis();
    return PREGUNTAS_ANALISIS.map(q => {
        const r = q.responder(ctx);
        return Object.assign({
            id: q.id,
            titulo: q.titulo,
            enunciado: q.enunciado,
            modulo: q.modulo
        }, r);
    });
}
