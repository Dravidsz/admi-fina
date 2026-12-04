/* ============================================================================
   hojas.js — Contenido de cada hoja del libro de Excel
   ----------------------------------------------------------------------------
   Traduce los módulos del aplicativo a hojas. Cada hoja se arma con los
   resultados del motor, no con el texto de la pantalla: los importes salen
   como números y las explicaciones como prosa.

   La fuente única de verdad de cada cifra sigue siendo el motor de cálculo
   (js/engine.js); este archivo solo decide cómo se presenta en la hoja.

   Al final del archivo, `HOJAS_POR_MODULO` declara qué hojas exporta cada
   módulo: el botón de descarga de cada módulo consulta esa tabla, y la
   descarga global la recorre en el orden del menú.
   ========================================================================== */

/** Tipos de celda por razón: define el formato numérico en Excel. */
const TIPO_EXCEL_RAZON = {
    margenUtilidad: 'pct',
    roa: 'pct',
    roe: 'pct',
    rotacionCxc: 'veces',
    ppc: 'dias',
    rotacionInventario: 'veces',
    rotacionActivosFijos: 'veces',
    rotacionActivosTotales: 'veces',
    razonCirculante: 'veces',
    razonRapida: 'veces',
    deudasActivos: 'pct',
    rotacionInteresGanado: 'veces',
    coberturaCargosFijos: 'veces'
};

/** Celda de una razón según su tipo. */
function celdaRazon(valor, tipo, negrita = false) {
    if (!esNumero(valor)) return celdaTexto(TEXTO_SIN_DATOS, 3);
    if (tipo === 'pct') return { t: 'n', v: valor, s: negrita ? 7 : 5 };
    if (tipo === 'dias') return { t: 'n', v: valor, s: negrita ? 19 : 14 };
    return { t: 'n', v: valor, s: negrita ? 20 : 15 };
}

/**
 * Celda de una participación o una variación expresada en porcentaje.
 *
 * El motor y la interfaz trabajan con **puntos porcentuales** (9.03 significa
 * «nueve punto cero tres por ciento»); Excel espera la **fracción** (0.0903)
 * para poder aplicar su formato de porcentaje. Esta celda hace la conversión
 * y escribe el número con el formato nativo de Excel.
 */
function celdaPorcentaje(valor, negrita = false) {
    if (!esNumero(valor)) return celdaTexto(TEXTO_SIN_DATOS, 3);
    return { t: 'n', v: valor / 100, s: negrita ? 7 : 5 };
}

/** Variación porcentual entre dos cifras; null si la base es cero. */
function variacionExcel(desde, hasta) {
    if (!esNumero(desde) || !esNumero(hasta) || desde === 0) return null;
    return ((hasta - desde) / Math.abs(desde)) * 100;
}

/** Participación porcentual sobre una base; null si la base es cero. */
function participacionExcel(valor, base) {
    if (!esNumero(valor) || !esNumero(base) || base === 0) return null;
    return (valor / base) * 100;
}

/** Quita las marcas de negrita del texto de las respuestas. */
function sinNegritas(texto) {
    return String(texto).replace(/\*\*/g, '');
}

/* ── Hoja 1 · Resumen ───────────────────────────────────────────────────── */

function hojaResumen(ctx) {
    const { inc24, inc25, ratios, bal24, bal25, cf24, cf25 } = ctx;
    const filas = [];

    filas.push(filaTitulo('QBITEC — Resumen financiero · Industrias Plásticas Altamira, S.A.'));
    filas.push(filaNota('Cifras calculadas por el aplicativo a partir de la captura vigente. '
        + 'Los importes están en dólares estadounidenses y las razones llevan el formato nativo de Excel.', 6));

    // ── Estado de resultados ──────────────────────────────────────────────
    filas.push(filaSeccion('Estado de resultados', 6));
    filas.push(filaEncabezada(['Partida', '2024', '2025', 'Δ USD', 'Δ %', 'Δ % VN 2025']));
    const resultado = [
        ['Ventas netas', inc24.ventasNetas, inc25.ventasNetas, true],
        ['Costo de ventas', inc24.costoVentas, inc25.costoVentas, false],
        ['Utilidad bruta', inc24.utilidadBruta, inc25.utilidadBruta, true],
        ['Gastos de operación', inc24.gastosOperativos, inc25.gastosOperativos, false],
        ['Utilidad de operación (UAII)', inc24.uaii, inc25.uaii, true],
        ['Utilidad antes de impuestos', inc24.uai, inc25.uai, false],
        ['Utilidad neta', inc24.utilidadNeta, inc25.utilidadNeta, true]
    ];
    resultado.forEach(([nombre, v24, v25, fuerte]) => {
        const delta = v25 - v24;
        const pct = variacionExcel(v24, v25);
        const part = participacionExcel(v25, inc25.ventasNetas);
        filas.push(filaHoja([
            celdaTexto(nombre, fuerte ? 17 : 3),
            celdaNum(v24, fuerte ? 6 : 4),
            celdaNum(v25, fuerte ? 6 : 4),
            celdaNum(delta, fuerte ? 6 : 4),
            celdaPorcentaje(pct, fuerte),
            celdaPorcentaje(part, fuerte)
        ]));
    });

    // ── Razones ───────────────────────────────────────────────────────────
    filas.push(filaSeccion('Razones financieras', 6));
    filas.push(filaEncabezada(['Razón', '2024', '2025', 'Industria', 'Favorable', 'Estado 2025']));
    RATIO_DEFS.forEach(def => {
        const r24 = ratios[2024][def.key];
        const r25 = ratios[2025][def.key];
        const estado = getStatus(r25.value, r24.ref, r25.favorable, r25.motivo);
        const tipo = TIPO_EXCEL_RAZON[def.key];
        filas.push(filaHoja([
            celdaTexto(def.nombre, 3),
            celdaRazon(r24.value, tipo),
            celdaRazon(r25.value, tipo, true),
            celdaRazon(r24.ref, tipo),
            celdaTexto(r24.favorable === 'mayor' ? 'Mayor' : 'Menor', 18),
            celdaTexto(estado.text, 3)
        ]));
    });

    // ── Liquidez y flujo ──────────────────────────────────────────────────
    filas.push(filaSeccion('Liquidez, flujo y capital de trabajo', 6));
    filas.push(filaEncabezada(['Concepto', '2024', '2025', 'Δ USD', 'Δ %', '']));
    const extras = [
        ['Razón circulante', ratios[2024].razonCirculante.value, ratios[2025].razonCirculante.value, 'veces'],
        ['Razón rápida', ratios[2024].razonRapida.value, ratios[2025].razonRapida.value, 'veces'],
        ['Total activos', bal24.totalActivos, bal25.totalActivos, 'money'],
        ['Capital de trabajo', bal24.activoCirculante - bal24.pasivoCirculante, bal25.activoCirculante - bal25.pasivoCirculante, 'money'],
        ['Flujo neto de operación', cf24.op.operacion, cf25.op.operacion, 'money'],
        ['Flujo de efectivo libre', cf24.flujoLibre, cf25.flujoLibre, 'money'],
        ['Caja final', cf24.cajaFin, cf25.cajaFin, 'money']
    ];
    extras.forEach(([nombre, v24, v25, tipo]) => {
        const delta = v25 - v24;
        const pct = variacionExcel(v24, v25);
        filas.push(filaHoja([
            celdaTexto(nombre, 3),
            tipo === 'money' ? celdaNum(v24, 4) : celdaRazon(v24, tipo),
            tipo === 'money' ? celdaNum(v25, 6) : celdaRazon(v25, tipo, true),
            tipo === 'money' ? celdaNum(delta, 4) : celdaTexto('', 3),
            tipo === 'money' ? celdaPorcentaje(pct) : celdaTexto('', 3),
            celdaTexto('', 3)
        ]));
    });

    return { nombre: 'Resumen', anchos: [42, 16, 16, 16, 14, 22], filas };
}

/* ── Hoja 2 · Captura ───────────────────────────────────────────────────── */

function hojaCaptura(ctx) {
    const filas = [];
    filas.push(filaTitulo('1. Captura y validación — balanza de cuentas'));
    filas.push(filaNota('Valores capturados. Los importes van sin separadores para que la hoja los reconozca como números.', 9));
    filas.push(filaEncabezada(['ID', 'Cuenta', 'Grupo', 'Línea', 'Naturaleza', 'Saldo 2023', 'Saldo 2024', 'Debe 2025', 'Haber 2025']));

    let total2023 = 0, total2024 = 0, totalDebe = 0, totalHaber = 0;
    ctx.accounts.forEach(a => {
        const s23 = a.saldo_2023 === null || a.saldo_2023 === undefined ? null : aNumero(a.saldo_2023, 0);
        const s24 = a.saldo_2024 === null || a.saldo_2024 === undefined ? null : aNumero(a.saldo_2024, 0);
        const debe = aNumero(a.debe_2025, 0);
        const haber = aNumero(a.haber_2025, 0);
        if (s23 !== null) total2023 += s23;
        if (s24 !== null) total2024 += s24;
        totalDebe += debe;
        totalHaber += haber;
        filas.push(filaHoja([
            celdaEntero(a.id, 18),
            celdaTexto(a.cuenta, 3),
            celdaTexto(a.grupo, 3),
            celdaTexto(a.linea, 3),
            celdaTexto(a.naturaleza, 18),
            s23 === null ? celdaTexto('', 3) : celdaNum(s23, 4),
            s24 === null ? celdaTexto('', 3) : celdaNum(s24, 4),
            celdaNum(debe, 4),
            celdaNum(haber, 4)
        ]));
    });

    filas.push(filaHoja([
        celdaTexto('', 8),
        celdaTexto('Totales', 8),
        celdaTexto('', 8), celdaTexto('', 8), celdaTexto('', 8),
        celdaNum(total2023, 12),
        celdaNum(total2024, 12),
        celdaNum(totalDebe, 12),
        celdaNum(totalHaber, 12)
    ]));

    const dif = totalDebe - totalHaber;
    filas.push(filaHoja([
        celdaTexto('', 16),
        celdaTexto(`Diferencia entre el Debe y el Haber de 2025: ${fmtMoney(dif)}`
            + (Math.abs(dif) <= 0.005 ? ' (cuadra)' : ' (no cuadra)'), 16),
        celdaTexto('', 16), celdaTexto('', 16), celdaTexto('', 16),
        celdaTexto('', 16), celdaTexto('', 16), celdaTexto('', 16), celdaTexto('', 16)
    ]));

    return { nombre: '1. Captura', anchos: [6, 42, 22, 22, 12, 16, 16, 16, 16], filas };
}

/* ── Hoja 3 · Estado de resultados ──────────────────────────────────────── */

function hojaEstadoResultados(ctx) {
    const { inc24, inc25 } = ctx;
    const filas = [];
    filas.push(filaTitulo('2. Estado de resultados comparativo'));
    filas.push(filaNota('El costo de ventas integra materiales, mano de obra directa y costos indirectos de fabricación. '
        + 'Las cifras provienen de la captura vigente del aplicativo.', 5));

    filas.push(filaEncabezada(['Partida', '2024', '2025', 'Δ USD', 'Δ %']));

    const partidas = [
        ['Ventas brutas', inc24.ventasBrutas, inc25.ventasBrutas, false],
        ['Devoluciones y descuentos', inc24.devoluciones, inc25.devoluciones, false],
        ['Ventas netas', inc24.ventasNetas, inc25.ventasNetas, true],
        ['Costo de materiales', inc24.costoMateriales, inc25.costoMateriales, false],
        ['Mano de obra directa', inc24.manoObra, inc25.manoObra, false],
        ['Costos indirectos', inc24.cif, inc25.cif, false],
        ['Costo de ventas', inc24.costoVentas, inc25.costoVentas, true],
        ['Utilidad bruta', inc24.utilidadBruta, inc25.utilidadBruta, true],
        ['Gastos de operación', inc24.gastosOperativos, inc25.gastosOperativos, false],
        ['Utilidad de operación (UAII)', inc24.uaii, inc25.uaii, true],
        ['Ingresos financieros', inc24.ingresosFinancieros, inc25.ingresosFinancieros, false],
        ['Gastos por intereses', -inc24.intereses, -inc25.intereses, false],
        ['Pérdidas extraordinarias', -inc24.perdidasExtra, -inc25.perdidasExtra, false],
        ['Utilidad antes de impuestos', inc24.uai, inc25.uai, true],
        ['ISR del periodo', -inc24.isr, -inc25.isr, false],
        ['Utilidad neta', inc24.utilidadNeta, inc25.utilidadNeta, true]
    ];

    partidas.forEach(([nombre, v24, v25, fuerte]) => {
        const delta = v25 - v24;
        const pct = variacionExcel(v24, v25);
        filas.push(filaHoja([
            celdaTexto(nombre, fuerte ? 17 : 3),
            celdaNum(v24, fuerte ? 6 : 4),
            celdaNum(v25, fuerte ? 6 : 4),
            celdaNum(delta, fuerte ? 6 : 4),
            celdaPorcentaje(pct, fuerte)
        ]));
    });

    // Utilidad por acción: puede no ser calculable (acciones en cero).
    const upa24 = esNumero(inc24.upa) ? inc24.upa : null;
    const upa25 = esNumero(inc25.upa) ? inc25.upa : null;
    filas.push(filaHoja([
        celdaTexto('Utilidad por acción', 3),
        upa24 === null ? celdaTexto(inc24.upaMotivo || TEXTO_SIN_DATOS, 3) : celdaNum(upa24, 4),
        upa25 === null ? celdaTexto(inc25.upaMotivo || TEXTO_SIN_DATOS, 3) : celdaNum(upa25, 4),
        upa24 === null || upa25 === null ? celdaTexto('', 3) : celdaNum(upa25 - upa24, 4),
        upa24 === null || upa25 === null ? celdaTexto('', 3) : celdaPorcentaje(variacionExcel(upa24, upa25))
    ]));

    return { nombre: '2. Estado de resultados', anchos: [38, 18, 18, 18, 14], filas };
}

/* ── Hoja 4 · Balance general ───────────────────────────────────────────── */

function hojaBalance(ctx) {
    // Los años exportados son los que el usuario tiene seleccionados en el
    // módulo 3; si no se indica ninguno, se exportan los tres del caso.
    const anios = (ctx.aniosBalance && ctx.aniosBalance.length)
        ? ctx.aniosBalance.slice().sort((a, b) => a - b)
        : [2023, 2024, 2025];
    const balances = anios.map(year => ({ year, bal: calcBalance(ctx.accounts, ctx.params, year) }));
    const anterior = anios.length - 2;
    const columnas = anios.length + 3;      // Partida + años + Δ USD + Δ %
    const filas = [];
    filas.push(filaTitulo('3. Balance general comparativo'));
    filas.push(filaNota('Costo histórico menos depreciación acumulada. Los saldos son al cierre de cada ejercicio.', columnas));
    filas.push(filaEncabezada([
        'Partida',
        ...anios.map(String),
        anios.length > 1 ? `Δ USD ${anios[anios.length - 1]}-${anios[anios.length - 2]}` : 'Δ USD',
        'Δ %'
    ]));

    BALANCE_FILAS.forEach(([tipo, texto, fn]) => {
        if (tipo === 'seccion') {
            filas.push(filaSeccion(texto, columnas));
            return;
        }
        const valores = balances.map(b => fn(b.bal));
        const vAnterior = valores[anterior];
        const vUltimo = valores[valores.length - 1];
        const fuerte = tipo === 'total' || tipo === 'subtotal';
        const delta = (esNumero(vAnterior) && esNumero(vUltimo)) ? vUltimo - vAnterior : null;
        const pct = variacionExcel(vAnterior, vUltimo);
        filas.push(filaHoja([
            celdaTexto(texto, fuerte ? 17 : 3),
            ...valores.map(v => celdaNum(v, fuerte ? 6 : 4)),
            celdaNum(delta, fuerte ? 6 : 4),
            celdaPorcentaje(pct, fuerte)
        ]));
    });

    return { nombre: '3. Balance general', anchos: [44, ...anios.map(() => 18), 20, 14], filas };
}

/* ── Hoja 5 · Flujo de efectivo ─────────────────────────────────────────── */

function hojaFlujoEfectivo(ctx) {
    const cf24 = ctx.cf24;
    const cf25 = ctx.cf25;
    const filas = [];
    filas.push(filaTitulo('4. Estado de flujo de efectivo — método indirecto'));
    filas.push(filaNota('Una salida de efectivo se escribe en negativo: la columna suma sin ambigüedad.', 3));
    filas.push(filaEncabezada(['Concepto', '2024', '2025']));

    const secciones = [
        ['Actividades de operación', [
            ['Utilidad neta', cf24.op.utilidadNeta, cf25.op.utilidadNeta],
            ['Depreciación', cf24.op.depreciacion, cf25.op.depreciacion],
            ['Amortización de intangibles', cf24.op.amortizacion, cf25.op.amortizacion],
            ['Variación cuentas por cobrar netas', cf24.op.efectoCartera, cf25.op.efectoCartera],
            ['Variación de inventarios', cf24.op.efectoInventario, cf25.op.efectoInventario],
            ['Variación de pagos anticipados', cf24.op.efectoAnticipados, cf25.op.efectoAnticipados],
            ['Variación de proveedores', cf24.op.efectoProveedores, cf25.op.efectoProveedores],
            ['Variación gastos acumulados', cf24.op.efectoGastosAcum, cf25.op.efectoGastosAcum],
            ['Variación ISR por pagar', cf24.op.efectoIsrPorPagar, cf25.op.efectoIsrPorPagar],
            ['Flujo neto de operación', cf24.op.operacion, cf25.op.operacion, true]
        ]],
        ['Actividades de inversión', [
            ['Compra de activos fijos', cf24.inv.compraFijos, cf25.inv.compraFijos],
            ['Compra de intangibles', cf24.inv.compraIntangibles, cf25.inv.compraIntangibles],
            ['Venta neta de valores negociables', cf24.inv.deltaValoresNeg, cf25.inv.deltaValoresNeg],
            ['Movimiento neto inversiones a largo plazo', cf24.inv.deltaInvLargo, cf25.inv.deltaInvLargo],
            ['Flujo neto de inversión', cf24.inv.inversion, cf25.inv.inversion, true]
        ]],
        ['Actividades de financiamiento', [
            ['Aumento documentos por pagar', cf24.fin.deltaDoc, cf25.fin.deltaDoc],
            ['Préstamo largo plazo (movimiento neto)', cf24.fin.deltaPorcion + cf24.fin.deltaPrestamoLargo, cf25.fin.deltaPorcion + cf25.fin.deltaPrestamoLargo],
            ['Movimiento de bonos', cf24.fin.deltaBonos, cf25.fin.deltaBonos],
            ['Dividendos pagados', cf24.fin.dividendosPagados, cf25.fin.dividendosPagados],
            ['Flujo neto de financiamiento', cf24.fin.financiamiento, cf25.fin.financiamiento, true]
        ]],
        ['Caja', [
            ['Variación neta de caja', cf24.variacion, cf25.variacion, true],
            ['Caja inicial', cf24.cajaInicio, cf25.cajaInicio],
            ['Caja final', cf24.cajaFin, cf25.cajaFin, true],
            ['Flujo de efectivo libre', cf24.flujoLibre, cf25.flujoLibre, true]
        ]]
    ];

    secciones.forEach(([titulo, items]) => {
        filas.push(filaSeccion(titulo, 3));
        items.forEach(item => {
            const [nombre, v24, v25, fuerte] = item;
            filas.push(filaHoja([
                celdaTexto(nombre, fuerte ? 17 : 3),
                celdaNum(v24, fuerte ? 6 : 4),
                celdaNum(v25, fuerte ? 6 : 4)
            ]));
        });
    });

    return { nombre: '4. Flujo de efectivo', anchos: [46, 20, 20], filas };
}

/* ── Hoja 6 · Razones y Du Pont ─────────────────────────────────────────── */

function hojaRazones(ctx) {
    const { ratios, dupont } = ctx;
    const filas = [];
    filas.push(filaTitulo('5. Razones financieras y sistema Du Pont'));
    filas.push(filaNota('Las razones se comparan con el promedio de la industria. La columna «Favorable» indica en qué '
        + 'dirección mejora cada razón; el semáforo compara el valor de 2025 contra esa referencia.', 9));

    filas.push(filaSeccion('Razones financieras', 9));
    filas.push(filaEncabezada(['Razón', 'Categoría', 'Fórmula', '2024', '2025', 'Industria', 'Favorable', 'Estado 2024', 'Estado 2025']));

    RATIO_DEFS.forEach(def => {
        const r24 = ratios[2024][def.key];
        const r25 = ratios[2025][def.key];
        const tipo = TIPO_EXCEL_RAZON[def.key];
        const cat = categoriaDe(def.key);
        const guia = GUIA_RAZONES.find(g => g.key === def.key);
        const s24 = getStatus(r24.value, r24.ref, r24.favorable, r24.motivo);
        const s25 = getStatus(r25.value, r24.ref, r25.favorable, r25.motivo);
        filas.push(filaHoja([
            celdaTexto(def.nombre, 3),
            celdaTexto(cat ? cat.nombre : '', 3),
            celdaTexto(guia ? guia.formula : '', 3),
            celdaRazon(r24.value, tipo),
            celdaRazon(r25.value, tipo, true),
            celdaRazon(r24.ref, tipo),
            celdaTexto(r24.favorable === 'mayor' ? 'Mayor' : 'Menor', 18),
            celdaTexto(s24.text, 3),
            celdaTexto(s25.text, 3)
        ]));
    });

    // ── Du Pont ───────────────────────────────────────────────────────────
    filas.push(filaSeccion('Sistema Du Pont', 3));
    filas.push(filaEncabezada(['Factor', '2024', '2025']));
    const factores = [
        ['Margen neto, m', dupont[2024].m, dupont[2025].m, 'pct'],
        ['Rotación de activos totales, t', dupont[2024].t, dupont[2025].t, 'factor'],
        ['Deudas / activos, d', dupont[2024].d, dupont[2025].d, 'pct'],
        ['Multiplicador del capital, L', dupont[2024].L, dupont[2025].L, 'factor'],
        ['ROA = m × t', dupont[2024].roa, dupont[2025].roa, 'pct'],
        ['ROE = m × t × L', dupont[2024].roe, dupont[2025].roe, 'pct']
    ];
    factores.forEach(([nombre, v24, v25, tipo]) => {
        const fuerte = nombre.startsWith('ROE');
        const celda = (v) => {
            if (!esNumero(v)) return celdaTexto(TEXTO_SIN_DATOS, 3);
            if (tipo === 'pct') return { t: 'n', v, s: fuerte ? 7 : 5 };
            return { t: 'n', v, s: fuerte ? 10 : 9 };
        };
        filas.push(filaHoja([celdaTexto(nombre, fuerte ? 17 : 3), celda(v24), celda(v25)]));
    });

    filas.push(filaSeccion('Aporte a la variación del ROE', 2));
    filas.push(filaEncabezada(['Factor', 'Aporte (p.p.)']));
    const aportes = [
        ['Margen', dupont.aportes.margen],
        ['Rotación de activos', dupont.aportes.rotacion],
        ['Apalancamiento', dupont.aportes.apalancamiento],
        ['Variación total del ROE', dupont.aportes.total]
    ];
    aportes.forEach(([nombre, valor]) => {
        const fuerte = nombre.startsWith('Variación');
        filas.push(filaHoja([
            celdaTexto(nombre, fuerte ? 17 : 3),
            celdaPuntos(esNumero(valor) ? valor * 100 : null, fuerte ? 6 : 4)
        ]));
    });

    // ── Guía de interpretación ────────────────────────────────────────────
    filas.push(filaSeccion('Guía de interpretación: qué mide cada razón y por qué se usa', 4));
    filas.push(filaEncabezada(['Razón', 'Qué mide', 'Por qué se usa', 'Lectura en el caso']));
    const ctxGuia = {
        ratios, dupont,
        inc: { 2024: ctx.inc24, 2025: ctx.inc25 },
        bal: { 2024: ctx.bal24, 2025: ctx.bal25 },
        dias: aNumero(ctx.params.dias_comerciales, 0)
    };
    RATIO_DEFS.forEach(def => {
        const guia = GUIA_RAZONES.find(g => g.key === def.key);
        if (!guia) return;
        const fmtPorClave = {};
        const fmtPlanoPorClave = {};
        RATIO_DEFS.forEach(d => {
            fmtPorClave[d.key] = d.fmt;
            fmtPlanoPorClave[d.key] = (d.fmt === fmtPctRazon || d.fmt === fmtDaysRazon) ? d.fmt : fmtVeces;
        });
        const lectura = lecturaGuia(def.key, Object.assign({}, ctxGuia, {
            formato: fmtPorClave[def.key],
            plano: fmtPlanoPorClave[def.key]
        }));
        filas.push(filaHoja([
            celdaTexto(def.nombre, 17),
            celdaTexto(guia.mide, 13),
            celdaTexto(guia.para, 13),
            celdaTexto(lectura, 13)
        ], { h: 78 }));
    });

    return { nombre: '5. Razones y Du Pont', anchos: [28, 20, 34, 46, 46, 62, 12, 20, 20], filas };
}

/* ── Hojas 7 · Análisis horizontal y vertical ───────────────────────────── */

function hojasAnalisis(ctx) {
    const { inc24, inc25, bal24, bal25 } = ctx;
    const hv = calcHorizontalVertical(ctx.accounts, ctx.params);

    /* 7a · Estado de resultados */
    const filasA = [];
    filasA.push(filaTitulo('6a. Análisis horizontal y vertical — estado de resultados'));
    filasA.push(filaNota('La variación horizontal compara 2025 contra 2024; la vertical mide cada partida sobre las ventas netas.', 7));
    filasA.push(filaEncabezada(['Partida', '2024', '2025', 'Δ USD', 'Δ %', '% VN 2024', '% VN 2025']));

    const partidas = [
        ['Ventas brutas', inc24.ventasBrutas, inc25.ventasBrutas, false],
        ['Devoluciones y descuentos', -inc24.devoluciones, -inc25.devoluciones, false],
        ['Ventas netas', inc24.ventasNetas, inc25.ventasNetas, true],
        ['Costo de materiales', inc24.costoMateriales, inc25.costoMateriales, false],
        ['Mano de obra directa', inc24.manoObra, inc25.manoObra, false],
        ['Costos indirectos', inc24.cif, inc25.cif, false],
        ['Costo de ventas', inc24.costoVentas, inc25.costoVentas, true],
        ['Utilidad bruta', inc24.utilidadBruta, inc25.utilidadBruta, true]
    ];
    inc24.detalleGastos.forEach(g24 => {
        const g25 = inc25.detalleGastos.find(g => g.id === g24.id);
        partidas.push([g24.nombre, g24.valor, g25 ? g25.valor : 0, false]);
    });
    partidas.push(
        ['Gastos de operación', inc24.gastosOperativos, inc25.gastosOperativos, true],
        ['UAII', inc24.uaii, inc25.uaii, true],
        ['Ingresos financieros', inc24.ingresosFinancieros, inc25.ingresosFinancieros, false],
        ['Intereses', -inc24.intereses, -inc25.intereses, false],
        ['Pérdidas extraordinarias', -inc24.perdidasExtra, -inc25.perdidasExtra, false],
        ['UAI', inc24.uai, inc25.uai, true],
        ['ISR del periodo', inc24.isr, inc25.isr, false],
        ['Utilidad neta', inc24.utilidadNeta, inc25.utilidadNeta, true]
    );

    partidas.forEach(([nombre, v24, v25, fuerte]) => {
        const delta = v25 - v24;
        const pct = variacionExcel(v24, v25);
        filasA.push(filaHoja([
            celdaTexto(nombre, fuerte ? 17 : 3),
            celdaNum(v24, fuerte ? 6 : 4),
            celdaNum(v25, fuerte ? 6 : 4),
            celdaNum(delta, fuerte ? 6 : 4),
            celdaPorcentaje(pct, fuerte),
            celdaPorcentaje(participacionExcel(v24, inc24.ventasNetas), fuerte),
            celdaPorcentaje(participacionExcel(v25, inc25.ventasNetas), fuerte)
        ]));
    });

    /* 7b · Balance general */
    const filasB = [];
    filasB.push(filaTitulo('6b. Análisis horizontal y vertical — balance general'));
    filasB.push(filaNota('La participación vertical del balance se mide sobre el total de activos de cada año.', 7));
    filasB.push(filaEncabezada(['Partida', '2024', '2025', 'Δ USD', 'Δ %', '% activo 2024', '% activo 2025']));

    const balance = [
        ['Activos', null],
        ['Caja y bancos', bal24.caja, bal25.caja, false],
        ['Valores negociables', bal24.valoresNegociables, bal25.valoresNegociables, false],
        ['Cuentas por cobrar comerciales', bal24.cxcBrutas, bal25.cxcBrutas, false],
        ['Estimación para cuentas incobrables', -bal24.estimacionCxc, -bal25.estimacionCxc, false],
        ['Cuentas por cobrar netas', bal24.cxcNetas, bal25.cxcNetas, true],
        ['Inventario total', bal24.inventarioTotal, bal25.inventarioTotal, false],
        ['Gastos pagados por anticipado', bal24.pagosAnticipados, bal25.pagosAnticipados, false],
        ['Activos circulantes', bal24.activoCirculante, bal25.activoCirculante, true],
        ['Terrenos', bal24.terrenos, bal25.terrenos, false],
        ['Edificios', bal24.edificios, bal25.edificios, false],
        ['Maquinaria y equipo', bal24.maquinaria, bal25.maquinaria, false],
        ['Equipo de transporte', bal24.equipoTransporte, bal25.equipoTransporte, false],
        ['Mobiliario y equipo de oficina', bal24.mobiliario, bal25.mobiliario, false],
        ['Activos fijos al costo', bal24.activoFijoBruto, bal25.activoFijoBruto, true],
        ['Depreciación acumulada', -bal24.depreciacionAcumulada, -bal25.depreciacionAcumulada, false],
        ['Activos fijos netos', bal24.activoFijoNeto, bal25.activoFijoNeto, true],
        ['Activos intangibles', bal24.intangiblesBruto, bal25.intangiblesBruto, false],
        ['Amortización acumulada de intangibles', -bal24.amortAcumulada, -bal25.amortAcumulada, false],
        ['Inversiones a largo plazo', bal24.inversionesLargoPlazo, bal25.inversionesLargoPlazo, false],
        ['Otros activos netos', bal24.otrosActivosNetos, bal25.otrosActivosNetos, true],
        ['Total activos', bal24.totalActivos, bal25.totalActivos, true],
        ['Pasivos y capital', null],
        ['Cuentas por pagar a proveedores', bal24.proveedores, bal25.proveedores, false],
        ['Documentos por pagar', bal24.documentosPagar, bal25.documentosPagar, false],
        ['Gastos acumulados por pagar', bal24.gastosAcumulados, bal25.gastosAcumulados, false],
        ['Impuesto sobre la renta por pagar', bal24.isrPorPagar, bal25.isrPorPagar, false],
        ['Porción corriente de la deuda a largo plazo', bal24.porcionCorrienteDeuda, bal25.porcionCorrienteDeuda, false],
        ['Dividendos por pagar', bal24.dividendosPorPagar, bal25.dividendosPorPagar, false],
        ['Pasivos circulantes', bal24.pasivoCirculante, bal25.pasivoCirculante, true],
        ['Préstamo bancario a largo plazo', bal24.prestamoLargo, bal25.prestamoLargo, false],
        ['Bonos por pagar', bal24.bonos, bal25.bonos, false],
        ['Pasivos a largo plazo', bal24.pasivoLargoPlazo, bal25.pasivoLargoPlazo, true],
        ['Total pasivos', bal24.totalPasivos, bal25.totalPasivos, true],
        ['Capital común', bal24.capitalComun, bal25.capitalComun, false],
        ['Capital pagado en exceso del valor nominal', bal24.capitalPagadoExceso, bal25.capitalPagadoExceso, false],
        ['Utilidades retenidas al cierre', bal24.retenidasCierre, bal25.retenidasCierre, false],
        ['Capital contable', bal24.capitalContable, bal25.capitalContable, true],
        ['Total pasivos y capital contable', bal24.totalPasivosCapital, bal25.totalPasivosCapital, true]
    ];

    balance.forEach(item => {
        if (item.length === 2) {
            filasB.push(filaSeccion(item[0], 7));
            return;
        }
        const [nombre, v24, v25, fuerte] = item;
        const delta = v25 - v24;
        const pct = variacionExcel(v24, v25);
        filasB.push(filaHoja([
            celdaTexto(nombre, fuerte ? 17 : 3),
            celdaNum(v24, fuerte ? 6 : 4),
            celdaNum(v25, fuerte ? 6 : 4),
            celdaNum(delta, fuerte ? 6 : 4),
            celdaPorcentaje(pct, fuerte),
            celdaPorcentaje(participacionExcel(v24, bal24.totalActivos), fuerte),
            celdaPorcentaje(participacionExcel(v25, bal25.totalActivos), fuerte)
        ]));
    });

    /* 7c · Detalle por cuenta */
    const filasC = [];
    filasC.push(filaTitulo('6c. Análisis horizontal y vertical — detalle por cuenta'));
    filasC.push(filaNota('El signo conserva el del estado: las cuentas correctoras y las deducciones del resultado van en negativo.', 10));
    filasC.push(filaEncabezada(['ID', 'Cuenta', 'Tipo', '2024', '2025', 'Δ USD', 'Δ %', '% vert. 2024', '% vert. 2025', 'Base vertical']));
    hv.filas.forEach(f => {
        filasC.push(filaHoja([
            celdaEntero(f.id, 18),
            celdaTexto(f.cuenta, 3),
            celdaTexto(f.tipo === 'resultado' ? 'Resultado' : 'Balance', 18),
            celdaNum(f.v24, 4),
            celdaNum(f.v25, 4),
            celdaNum(f.delta, 4),
            celdaPorcentaje(f.pctCambio),
            celdaPorcentaje(f.pctVertical24),
            celdaPorcentaje(f.pctVertical25),
            celdaTexto(f.baseVertical, 3)
        ]));
    });

    return [
        { nombre: '6a. Resultado H y V', anchos: [40, 16, 16, 16, 12, 14, 14], filas: filasA },
        { nombre: '6b. Balance H y V', anchos: [44, 16, 16, 16, 12, 15, 15], filas: filasB },
        { nombre: '6c. Detalle por cuenta', anchos: [6, 40, 12, 16, 16, 16, 12, 14, 14, 26], filas: filasC }
    ];
}

/* ── Hojas 8 · Indicadores complementarios ──────────────────────────────── */

function hojasIndicadores(ctx) {
    const { indicators, dupont } = ctx;
    const hojas = [];

    /* a. Escudo fiscal */
    const filasA = [];
    filasA.push(filaTitulo('7a. Escudo fiscal de depreciación y amortización'));
    filasA.push(filaEncabezada(['Concepto', 'USD']));
    filasA.push(filaHoja([celdaTexto('Ahorro fiscal por depreciación', 3), celdaNum(indicators.escudo.dep, 4)]));
    filasA.push(filaHoja([celdaTexto('Ahorro fiscal por amortización', 3), celdaNum(indicators.escudo.amort, 4)]));
    filasA.push(filaHoja([celdaTexto('Escudo fiscal total', 17), celdaNum(indicators.escudo.total, 6)]));
    filasA.push(filaSeccion('Escenario 2025: con los gastos registrados y sin depreciación ni amortización', 3));
    filasA.push(filaEncabezada(['Concepto', 'Con los gastos registrados', 'Sin depreciación ni amortización']));
    const esc = indicators.escudo.escenario;
    const escenario = [
        ['Utilidad antes de impuestos', esc.conGastos.uai, esc.sinGastos.uai, false],
        ['ISR', esc.conGastos.isr, esc.sinGastos.isr, false],
        ['Utilidad neta', esc.conGastos.utilidadNeta, esc.sinGastos.utilidadNeta, true],
        ['Depreciación y amortización que se suman en el flujo', esc.conGastos.depAmort, esc.sinGastos.depAmort, false],
        ['Ajuste neto por capital de trabajo', esc.conGastos.ajusteCapitalTrabajo, esc.sinGastos.ajusteCapitalTrabajo, false],
        ['Flujo neto de operación', esc.conGastos.flujo, esc.sinGastos.flujo, true]
    ];
    escenario.forEach(([nombre, a, b, fuerte]) => {
        filasA.push(filaHoja([
            celdaTexto(nombre, fuerte ? 17 : 3),
            celdaNum(a, fuerte ? 6 : 4),
            celdaNum(b, fuerte ? 6 : 4)
        ]));
    });
    hojas.push({ nombre: '7a. Escudo fiscal', anchos: [48, 24, 30], filas: filasA });

    /* b. Costo después del ISR */
    const filasB = [];
    filasB.push(filaTitulo('7b. Costo de intereses y arrendamientos después del ISR'));
    filasB.push(filaEncabezada(['Gasto', 'Antes de ISR', 'Después de ISR']));
    const inc25 = ctx.inc25;
    const arrendamientos = getAccountValue(ctx.accounts, 3, 2025);
    const filasBData = [
        ['Intereses', inc25.intereses, indicators.costoAfterIsr.intereses, false],
        ['Arrendamientos', arrendamientos, indicators.costoAfterIsr.arrendamientos, false],
        ['Total', inc25.intereses + arrendamientos, indicators.costoAfterIsr.intereses + indicators.costoAfterIsr.arrendamientos, true]
    ];
    filasBData.forEach(([nombre, a, b, fuerte]) => {
        filasB.push(filaHoja([
            celdaTexto(nombre, fuerte ? 17 : 3),
            celdaNum(a, fuerte ? 6 : 4),
            celdaNum(b, fuerte ? 6 : 4)
        ]));
    });
    hojas.push({ nombre: '7b. Costo tras ISR', anchos: [30, 22, 22], filas: filasB });

    /* c. Valor en libros, UPA, dividendo y P/U */
    const filasC = [];
    filasC.push(filaTitulo('7c. Valor en libros, utilidad por acción, dividendo y relación P/U'));
    filasC.push(filaEncabezada(['Medida', '2024', '2025']));
    const va = indicators.valoresAccion;
    const celdaValor = (v, motivo, estilo) => (esNumero(v) ? celdaNum(v, estilo) : celdaTexto(motivo || TEXTO_SIN_DATOS, 3));
    filasC.push(filaHoja([celdaTexto('Valor en libros por acción', 3), celdaValor(va[2024].valorLibro, va[2024].valorLibroMotivo, 4), celdaValor(va[2025].valorLibro, va[2025].valorLibroMotivo, 4)]));
    filasC.push(filaHoja([celdaTexto('Utilidad por acción', 3), celdaValor(va[2024].upa, va[2024].upaMotivo, 4), celdaValor(va[2025].upa, va[2025].upaMotivo, 4)]));
    filasC.push(filaHoja([celdaTexto('Dividendo por acción', 3), celdaValor(va[2024].divPorAccion, va[2024].divPorAccionMotivo, 4), celdaValor(va[2025].divPorAccion, va[2025].divPorAccionMotivo, 4)]));
    filasC.push(filaHoja([celdaTexto('Relación P/U', 3), celdaValor(va[2024].pu, va[2024].puMotivo, 15), celdaValor(va[2025].pu, va[2025].puMotivo, 15)]));
    hojas.push({ nombre: '7c. Valor en libros y P/U', anchos: [32, 22, 22], filas: filasC });

    /* d. Ventas por producto */
    const filasD = [];
    filasD.push(filaTitulo('7d. Conciliación de ventas por producto'));
    filasD.push(filaEncabezada(['Producto', 'Unidades', 'Precio', 'Venta bruta', 'Participación']));
    const vp = indicators.ventasProducto;
    const prod = ctx.params.productos;
    [
        ['Garrafones', prod.garrafones.unidades, prod.garrafones.precio, vp.garrafones, vp.participacion.garrafones],
        ['Cubetas', prod.cubetas.unidades, prod.cubetas.precio, vp.cubetas, vp.participacion.cubetas]
    ].forEach(([nombre, unidades, precio, venta, part]) => {
        filasD.push(filaHoja([
            celdaTexto(nombre, 3),
            celdaEntero(unidades, 11),
            celdaNum(precio, 4),
            celdaNum(venta, 4),
            celdaPorcentaje(part)
        ]));
    });
    filasD.push(filaHoja([
        celdaTexto('Total', 17),
        celdaTexto('', 17), celdaTexto('', 17),
        celdaNum(vp.total, 6),
        celdaPorcentaje(100, true)
    ]));
    filasD.push(filaHoja([
        celdaTexto('Diferencia con las ventas brutas', 3),
        celdaTexto('', 3), celdaTexto('', 3),
        celdaNum(vp.diff, 4),
        celdaTexto('', 3)
    ]));
    hojas.push({ nombre: '7d. Ventas por producto', anchos: [26, 16, 14, 18, 16], filas: filasD });

    /* e. Utilidad neta frente a flujo de operación */
    const filasE = [];
    filasE.push(filaTitulo('7e. Utilidad neta frente a flujo de operación'));
    filasE.push(filaEncabezada(['Año', 'Utilidad neta', 'Flujo de operación', 'Flujo − utilidad']));
    [2024, 2025].forEach(year => {
        const d = indicators.utilidadVsFlujo[year];
        filasE.push(filaHoja([
            celdaEntero(year, 18),
            celdaNum(d.utilidad, 4),
            celdaNum(d.flujo, 4),
            celdaNum(d.diferencia, 4)
        ]));
    });
    filasE.push(filaSeccion('Tres mayores ajustes de capital de trabajo, por valor absoluto', 3));
    filasE.push(filaEncabezada(['Año', 'Ajuste', 'Efecto sobre el efectivo']));
    [2024, 2025].forEach(year => {
        indicators.utilidadVsFlujo[year].ajustes.slice(0, 3).forEach(a => {
            filasE.push(filaHoja([
                celdaEntero(year, 18),
                celdaTexto(a.nombre, 3),
                celdaNum(a.valor, 4)
            ]));
        });
    });
    hojas.push({ nombre: '7e. Utilidad vs flujo', anchos: [10, 40, 24], filas: filasE });

    /* f. Du Pont */
    const filasF = [];
    filasF.push(filaTitulo('7f. Sistema Du Pont descompuesto'));
    filasF.push(filaEncabezada(['Factor', '2024', '2025']));
    [
        ['Margen neto, m', dupont[2024].m, dupont[2025].m, 'pct'],
        ['Rotación de activos totales, t', dupont[2024].t, dupont[2025].t, 'factor'],
        ['Deudas / activos, d', dupont[2024].d, dupont[2025].d, 'pct'],
        ['Multiplicador del capital, L', dupont[2024].L, dupont[2025].L, 'factor'],
        ['ROA', dupont[2024].roa, dupont[2025].roa, 'pct'],
        ['ROE', dupont[2024].roe, dupont[2025].roe, 'pct']
    ].forEach(([nombre, v24, v25, tipo]) => {
        const fuerte = nombre === 'ROE';
        const celda = (v) => {
            if (!esNumero(v)) return celdaTexto(TEXTO_SIN_DATOS, 3);
            if (tipo === 'pct') return { t: 'n', v, s: fuerte ? 7 : 5 };
            return { t: 'n', v, s: fuerte ? 10 : 9 };
        };
        filasF.push(filaHoja([celdaTexto(nombre, fuerte ? 17 : 3), celda(v24), celda(v25)]));
    });
    filasF.push(filaSeccion('Aporte a la variación del ROE', 2));
    filasF.push(filaEncabezada(['Factor', 'Aporte (p.p.)']));
    [
        ['Margen', dupont.aportes.margen],
        ['Rotación de activos', dupont.aportes.rotacion],
        ['Apalancamiento', dupont.aportes.apalancamiento],
        ['Variación total del ROE', dupont.aportes.total]
    ].forEach(([nombre, valor]) => {
        const fuerte = nombre.startsWith('Variación');
        filasF.push(filaHoja([
            celdaTexto(nombre, fuerte ? 17 : 3),
            celdaPuntos(esNumero(valor) ? valor * 100 : null, fuerte ? 6 : 4)
        ]));
    });
    hojas.push({ nombre: '7f. Du Pont', anchos: [30, 20, 20], filas: filasF });

    /* g. Costo de la política de crédito */
    const filasG = [];
    filasG.push(filaTitulo('7g. Costo de la política de crédito'));
    filasG.push(filaEncabezada(['Concepto', 'Valor']));
    const cc = indicators.costoCredito;
    const conceptos = [
        ['Periodo promedio de cobranza real', cc.ppcReal, 'dias'],
        ['Periodo promedio de cobranza de referencia', cc.ppcReferencia, 'dias'],
        ['Días de exceso', cc.diasExceso, 'dias'],
        ['Ventas netas del ejercicio', cc.ventasNetas, 'money'],
        ['Ventas diarias', cc.ventasDiarias, 'money'],
        ['Capital inmovilizado en cuentas por cobrar', cc.capitalInmovilizado, 'money'],
        ['Costo de la política de crédito', cc.costo, 'money']
    ];
    conceptos.forEach(([nombre, valor, tipo]) => {
        filasG.push(filaHoja([
            celdaTexto(nombre, 3),
            tipo === 'dias' ? celdaNum(valor, 14) : celdaNum(valor, 4)
        ]));
    });
    hojas.push({ nombre: '7g. Costo del crédito', anchos: [46, 22], filas: filasG });

    return hojas;
}

/* ── Hojas 9 · Preguntas de análisis ────────────────────────────────────── */

function hojasPreguntas(ctx) {
    const respuestas = construirRespuestasAnalisis();
    return respuestas.map(r => {
        const filas = [];
        filas.push(filaTitulo(`${r.id} — ${r.titulo}`));
        filas.push(filaHoja([
            celdaTexto('Enunciado', 17),
            celdaTexto(r.enunciado, 13)
        ], { h: 46 }));

        filas.push(filaSeccion('Respuesta', 2));
        r.respuesta.forEach(bloque => {
            if (bloque.tipo === 'lista') {
                bloque.items.forEach(item => {
                    filas.push(filaHoja([celdaTexto('•', 3), celdaTexto(sinNegritas(item), 13)], { h: 30 }));
                });
                return;
            }
            filas.push(filaHoja([celdaTexto('', 3), celdaTexto(sinNegritas(bloque.texto), 13)], { h: 56 }));
        });

        if (r.puntosClave && r.puntosClave.length) {
            filas.push(filaSeccion('Puntos clave para la sustentación', 2));
            r.puntosClave.forEach(p => {
                filas.push(filaHoja([celdaTexto('•', 3), celdaTexto(sinNegritas(p), 13)], { h: 30 }));
            });
        }

        if (r.evidencia && r.evidencia.filas.length) {
            filas.push(filaSeccion(r.evidencia.titulo || 'Cifras de respaldo', r.evidencia.columnas.length));
            filas.push(filaEncabezada(r.evidencia.columnas));
            r.evidencia.filas.forEach(filaEv => {
                const celdas = [celdaTexto(filaEv.etiqueta, 3)];
                [filaEv.v24, filaEv.v25].forEach((valor, i) => {
                    celdas.push(celdaEvidencia(valor, filaEv.tipo));
                });
                if (r.evidencia.columnas.length > 3) celdas.push(celdaTexto(filaEv.nota || '', 13));
                filas.push(filaHoja(celdas));
            });
        }

        return {
            nombre: nombreHojaPregunta(r.id, r.titulo),
            anchos: [34, 70, 24, 24],
            filas
        };
    });
}

/**
 * Nombre de la hoja de una consigna. Excel admite 31 caracteres: si el
 * título no cabe entero, se corta en la última palabra completa para que
 * el nombre no termine a media palabra.
 */
function nombreHojaPregunta(id, titulo) {
    const completo = `${id} ${titulo}`;
    if (completo.length <= 31) return completo;
    const recortado = completo.slice(0, 31);
    const corte = recortado.lastIndexOf(' ');
    return (corte > 0 ? recortado.slice(0, corte) : recortado).replace(/[\s,;.]+$/, '');
}

/**
 * Celda de la tabla de evidencia de una respuesta. El tipo decide el formato:
 * los porcentajes de la evidencia ya vienen en puntos porcentuales.
 */
function celdaEvidencia(valor, tipo) {
    if (!esNumero(valor)) return celdaTexto(TEXTO_SIN_DATOS, 3);
    switch (tipo) {
        case 'ratio': return { t: 'n', v: valor, s: 15 };
        case 'days': return { t: 'n', v: valor, s: 14 };
        case 'pct': return { t: 'n', v: valor, s: 4 };
        case 'pp': return { t: 'n', v: valor, s: 4 };
        case 'num': return { t: 'n', v: valor, s: 4 };
        default: return { t: 'n', v: valor, s: 4 };
    }
}

/* ── Hojas por módulo ───────────────────────────────────────────────────── */

/* ── Hoja 9 · Tablero de gráficos ────────────────────────────────────────── */

/**
 * Datos que el tablero de gráficos dibuja.
 *
 * La hoja deja las series en filas y en columnas, de modo que la hoja de
 * cálculo pueda graficarlas sin volver a escribir las cifras: es el mismo
 * motor el que las produce.
 */
function hojaTablero(ctx) {
    const { inc24, inc25, bal24, bal25, cf24, cf25, ratios, dupont } = ctx;
    const bal23 = calcBalance(ctx.accounts, ctx.params, 2023);
    const filas = [];

    filas.push(filaTitulo('9. Tablero de gráficos — datos de las series'));
    filas.push(filaNota('Cifras calculadas por el aplicativo a partir de la captura vigente. Son las mismas '
        + 'que dibuja el módulo 9, listas para graficar en la hoja de cálculo.', 6));

    // ── Magnitudes por ejercicio ──────────────────────────────────────────
    filas.push(filaSeccion('Magnitudes por ejercicio', 6));
    filas.push(filaEncabezada(['Concepto', '2023', '2024', '2025', 'Δ USD 2025 vs 2024', '']));
    const magnitudes = [
        ['Ventas netas', null, inc24.ventasNetas, inc25.ventasNetas],
        ['Utilidad neta', null, inc24.utilidadNeta, inc25.utilidadNeta],
        ['Total activos', bal23.totalActivos, bal24.totalActivos, bal25.totalActivos],
        ['Total pasivos', bal23.totalPasivos, bal24.totalPasivos, bal25.totalPasivos],
        ['Capital contable', bal23.capitalContable, bal24.capitalContable, bal25.capitalContable],
        ['Activo circulante', bal23.activoCirculante, bal24.activoCirculante, bal25.activoCirculante],
        ['Pasivo circulante', bal23.pasivoCirculante, bal24.pasivoCirculante, bal25.pasivoCirculante],
        ['Caja y bancos', bal23.caja, bal24.caja, bal25.caja]
    ];
    magnitudes.forEach(([nombre, v23, v24, v25]) => {
        const delta = esNumero(v25) && esNumero(v24) ? v25 - v24 : null;
        filas.push(filaHoja([
            celdaTexto(nombre),
            celdaNum(v23),
            celdaNum(v24),
            celdaNum(v25, 6),
            celdaNum(delta),
            celdaTexto('')
        ]));
    });

    // ── Cascada del estado de resultados 2025 ─────────────────────────────
    filas.push(filaSeccion('Cascada del estado de resultados 2025', 6));
    filas.push(filaEncabezada(['Paso', 'Importe', 'Acumulado', '', '', '']));
    const cascada = [
        ['Ventas netas', inc25.ventasNetas],
        ['Costo de ventas', -inc25.costoVentas],
        ['Utilidad bruta', inc25.utilidadBruta],
        ['Gastos de operación', -inc25.gastosOperativos],
        ['Utilidad de operación', inc25.uaii],
        ['Ingresos financieros', inc25.ingresosFinancieros],
        ['Gastos por intereses', -inc25.intereses],
        ['Pérdidas extraordinarias', -inc25.perdidasExtra],
        ['Utilidad antes de impuestos', inc25.uai],
        ['ISR del periodo', -inc25.isr],
        ['Utilidad neta', inc25.utilidadNeta]
    ];
    let acumulado = 0;
    cascada.forEach(([nombre, importe]) => {
        const esTotal = ['Ventas netas', 'Utilidad bruta', 'Utilidad de operación',
            'Utilidad antes de impuestos', 'Utilidad neta'].includes(nombre);
        acumulado = esTotal ? importe : acumulado + importe;
        filas.push(filaHoja([
            celdaTexto(nombre, esTotal ? 17 : 3),
            celdaNum(importe),
            celdaNum(acumulado),
            celdaTexto(''),
            celdaTexto(''),
            celdaTexto('')
        ]));
    });

    // ── Puente del ROE ─────────────────────────────────────────────────────
    filas.push(filaSeccion('Puente del ROE, 2024 → 2025', 6));
    filas.push(filaEncabezada(['Factor', '2024', '2025', 'Aporte (p.p.)', '', '']));
    const factores = [
        ['Margen neto (m)', dupont[2024].m, dupont[2025].m, dupont.aportes.margen],
        ['Rotación de activos (t)', dupont[2024].t, dupont[2025].t, dupont.aportes.rotacion],
        ['Multiplicador (L)', dupont[2024].L, dupont[2025].L, dupont.aportes.apalancamiento],
        ['ROA', dupont[2024].roa, dupont[2025].roa, null],
        ['ROE', dupont[2024].roe, dupont[2025].roe, dupont.aportes.total]
    ];
    factores.forEach(([nombre, v24, v25, aporte]) => {
        filas.push(filaHoja([
            celdaTexto(nombre, nombre === 'ROE' ? 17 : 3),
            celdaFactor(v24),
            celdaFactor(v25, true),
            aporte === null ? celdaTexto('') : celdaPuntos(aporte * 100),
            celdaTexto(''),
            celdaTexto('')
        ]));
    });

    // ── Flujo de efectivo por actividad ───────────────────────────────────
    filas.push(filaSeccion('Flujo de efectivo por actividad', 6));
    filas.push(filaEncabezada(['Concepto', '2024', '2025', 'Δ USD', '', '']));
    const flujos = [
        ['Flujo neto de operación', cf24.op.operacion, cf25.op.operacion],
        ['Flujo neto de inversión', cf24.inv.inversion, cf25.inv.inversion],
        ['Flujo neto de financiamiento', cf24.fin.financiamiento, cf25.fin.financiamiento],
        ['Flujo de efectivo libre', cf24.flujoLibre, cf25.flujoLibre],
        ['Caja final', cf24.cajaFin, cf25.cajaFin]
    ];
    flujos.forEach(([nombre, v24, v25]) => {
        filas.push(filaHoja([
            celdaTexto(nombre),
            celdaNum(v24),
            celdaNum(v25, 6),
            celdaNum(esNumero(v25) && esNumero(v24) ? v25 - v24 : null),
            celdaTexto(''),
            celdaTexto('')
        ]));
    });

    // ── Razones contra la industria ───────────────────────────────────────
    filas.push(filaSeccion('Razones: 2024, 2025 e industria', 6));
    filas.push(filaEncabezada(['Razón', '2024', '2025', 'Industria', 'Δ p.p. o Δ veces', '']));
    RATIO_DEFS.forEach(def => {
        const r24 = ratios[2024][def.key];
        const r25 = ratios[2025][def.key];
        const tipo = TIPO_EXCEL_RAZON[def.key];
        const delta = esNumero(r25.value) && esNumero(r24.value)
            ? (tipo === 'pct' ? (r25.value - r24.value) * 100 : r25.value - r24.value)
            : null;
        filas.push(filaHoja([
            celdaTexto(def.nombre),
            celdaRazon(r24.value, tipo),
            celdaRazon(r25.value, tipo, true),
            celdaRazon(r24.ref, tipo),
            tipo === 'pct' ? celdaPuntos(delta) : celdaNum(delta),
            celdaTexto('')
        ]));
    });

    return { nombre: '9. Tablero de gráficos', anchos: [38, 16, 16, 16, 18, 12], filas };
}

/** Celda de un factor de Du Pont: cuatro decimales. */
function celdaFactor(valor, negrita = false) {
    if (!esNumero(valor)) return celdaTexto(TEXTO_SIN_DATOS, 3);
    return { t: 'n', v: valor, s: negrita ? 10 : 9 };
}

/**
 * Qué hojas exporta cada módulo del aplicativo.
 *
 * La clave es el identificador del módulo en el menú (`data-module`): el
 * botón de descarga de cada módulo consulta esta tabla, y la descarga global
 * los recorre en el mismo orden en que aparecen en la columna izquierda.
 * `titulo` es el nombre legible del módulo: se usa en el botón y en el
 * nombre del archivo.
 */
const HOJAS_POR_MODULO = {
    capture: {
        titulo: 'Captura y validación',
        hojas: ctx => [hojaCaptura(ctx)]
    },
    income: {
        titulo: 'Estado de resultados',
        hojas: ctx => [hojaEstadoResultados(ctx)]
    },
    balance: {
        titulo: 'Balance comparativo',
        hojas: ctx => [hojaBalance(ctx)]
    },
    cashflow: {
        titulo: 'Flujo de efectivo',
        hojas: ctx => [hojaFlujoEfectivo(ctx)]
    },
    ratios: {
        titulo: 'Razones y Du Pont',
        hojas: ctx => [hojaRazones(ctx)]
    },
    analysis: {
        titulo: 'Análisis horizontal y vertical',
        hojas: ctx => hojasAnalisis(ctx)
    },
    indicators: {
        titulo: 'Indicadores complementarios',
        hojas: ctx => hojasIndicadores(ctx)
    },
    questions: {
        titulo: 'Preguntas de análisis',
        hojas: ctx => hojasPreguntas(ctx)
    },
    dashboard: {
        titulo: 'Tablero de gráficos',
        hojas: ctx => [hojaTablero(ctx)]
    }
};

/**
 * Hojas de un módulo concreto.
 *
 * @param {string} modulo  Clave del módulo (`data-module`).
 * @param {object} ctx     Contexto de exportación.
 * @returns {Array} Hojas del módulo; vacío si el módulo no existe.
 */
function hojasDelModulo(modulo, ctx) {
    const def = HOJAS_POR_MODULO[modulo];
    if (!def) return [];
    return def.hojas(ctx).filter(Boolean);
}

/**
 * Libro completo: el resumen ejecutivo y, detrás, las hojas de cada módulo
 * en el orden del menú.
 *
 * @param {object} ctx  Contexto de exportación.
 * @returns {Array} Todas las hojas del aplicativo.
 */
function hojasCompletas(ctx) {
    const hojas = [hojaResumen(ctx)];
    Object.keys(HOJAS_POR_MODULO).forEach(clave => {
        hojas.push(...hojasDelModulo(clave, ctx));
    });
    return hojas;
}
