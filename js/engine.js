/* =========================================================================
   engine.js — Motor de cálculo financiero.
   =========================================================================
   Reglas de trabajo:
     · Todos los importes se manejan como números; el formato visual (coma de
       millares, punto decimal, dos decimales) vive en format.js.
     · Toda división pasa por divisionSegura(): un divisor en cero produce
       «N/D · <motivo>» y nunca Infinity, NaN ni un semáforo engañoso.
     · El ISR es el único registro monetario que se redondea al centavo;
       el resto conserva la precisión completa y redondea sólo al mostrarse.
   ========================================================================= */

/* ── Acceso a las cuentas ─────────────────────────────────────────────── */

/**
 * Importe de una cuenta en su lado natural para el año indicado.
 * Coacciona a número para que un valor mal capturado (texto) no rompa las
 * sumas de la balanza por concatenación.
 */
function getAccountValue(accounts, id, year) {
    const acc = accounts.find(a => a.id === id);
    if (!acc) return 0;
    if (year === 2023) return aNumero(acc.saldo_2023, 0);
    if (year === 2024) return aNumero(acc.saldo_2024, 0);
    if (year === 2025) {
        if (acc.naturaleza === 'D') return aNumero(acc.debe_2025, 0);
        return aNumero(acc.haber_2025, 0);
    }
    return 0;
}

/* ── Estado de resultados ─────────────────────────────────────────────── */

function calcIncomeStatement(accounts, params, year) {
    let ventasBrutas, devoluciones, ventasNetas;
    let costoMateriales, manoObra, cif, costoVentas;
    let gastosOperativos = 0;
    let uaii, ingresosFinancieros, intereses, perdidasExtra;
    let uai, isr, utilidadNeta;

    if (year === 2024) {
        ventasBrutas = getAccountValue(accounts, 50, 2024);
        devoluciones = getAccountValue(accounts, 13, 2024);
        costoMateriales = getAccountValue(accounts, 8, 2024);
        manoObra = getAccountValue(accounts, 34, 2024);
        cif = getAccountValue(accounts, 9, 2024);
        ingresosFinancieros = getAccountValue(accounts, 29, 2024);
        intereses = getAccountValue(accounts, 25, 2024);
        perdidasExtra = getAccountValue(accounts, 39, 2024);
    } else {
        ventasBrutas = getAccountValue(accounts, 50, 2025);
        devoluciones = getAccountValue(accounts, 13, 2025);
        costoMateriales = getAccountValue(accounts, 8, 2025);
        manoObra = getAccountValue(accounts, 34, 2025);
        cif = getAccountValue(accounts, 9, 2025);
        ingresosFinancieros = getAccountValue(accounts, 29, 2025);
        intereses = getAccountValue(accounts, 25, 2025);
        perdidasExtra = getAccountValue(accounts, 39, 2025);
    }

    ventasNetas = ventasBrutas - devoluciones;
    costoVentas = costoMateriales + manoObra + cif;

    GASTOS_OPERATIVOS_IDS.forEach(id => {
        gastosOperativos += getAccountValue(accounts, id, year);
    });

    const utilidadBruta = ventasNetas - costoVentas;
    uaii = utilidadBruta - gastosOperativos;
    uai = uaii + ingresosFinancieros - intereses - perdidasExtra;

    // El impuesto se registra al centavo; la utilidad neta descuenta el ISR
    // una sola vez, sobre la base ya redondeada.
    isr = redondear(Math.max(0, uai * aNumero(params.isr, 0)), DECIMALES_MONEDA);
    utilidadNeta = uai - isr;

    const upaCalc = divisionSegura(utilidadNeta, aNumero(params.acciones, 0), 'acciones comunes en cero');

    return {
        ventasBrutas,
        devoluciones,
        ventasNetas,
        costoMateriales,
        manoObra,
        cif,
        costoVentas,
        utilidadBruta,
        gastosOperativos,
        detalleGastos: GASTOS_OPERATIVOS_IDS.map(id => ({
            id,
            nombre: accounts.find(a => a.id === id).cuenta,
            valor: getAccountValue(accounts, id, year)
        })),
        uaii,
        ingresosFinancieros,
        intereses,
        perdidasExtra,
        uai,
        isr,
        utilidadNeta,
        upa: upaCalc.valor,
        upaMotivo: upaCalc.motivo
    };
}

/* ── Balance general ──────────────────────────────────────────────────── */

function calcBalance(accounts, params, year) {
    const income = calcIncomeStatement(accounts, params, year);

    const caja = getAccountValue(accounts, 5, year);
    const valoresNegociables = getAccountValue(accounts, 49, year);
    const cxcBrutas = getAccountValue(accounts, 10, year);
    const estimacionCxc = getAccountValue(accounts, 19, year);
    const cxcNetas = cxcBrutas - estimacionCxc;
    const inventarioTotal = getAccountValue(accounts, 30, year) + getAccountValue(accounts, 31, year) + getAccountValue(accounts, 32, year);
    const pagosAnticipados = getAccountValue(accounts, 24, year);
    const activoCirculante = caja + valoresNegociables + cxcNetas + inventarioTotal + pagosAnticipados;

    const terrenos = getAccountValue(accounts, 47, year);
    const edificios = getAccountValue(accounts, 17, year);
    const maquinaria = getAccountValue(accounts, 36, year);
    const equipoTransporte = getAccountValue(accounts, 18, year);
    const mobiliario = getAccountValue(accounts, 37, year);
    const activoFijoBruto = terrenos + edificios + maquinaria + equipoTransporte + mobiliario;
    const depreciacionAcumulada = getAccountValue(accounts, 12, year);
    const activoFijoNeto = activoFijoBruto - depreciacionAcumulada;

    const intangiblesBruto = getAccountValue(accounts, 1, year);
    const amortAcumulada = getAccountValue(accounts, 2, year);
    const inversionesLargoPlazo = getAccountValue(accounts, 33, year);
    const otrosActivosNetos = intangiblesBruto - amortAcumulada + inversionesLargoPlazo;

    const totalActivos = activoCirculante + activoFijoNeto + otrosActivosNetos;

    const proveedores = getAccountValue(accounts, 11, year);
    const documentosPagar = getAccountValue(accounts, 16, year);
    const gastosAcumulados = getAccountValue(accounts, 23, year);
    const isrPorPagar = getAccountValue(accounts, 28, year);
    const porcionCorrienteDeuda = getAccountValue(accounts, 40, year);
    const dividendosPorPagar = getAccountValue(accounts, 15, year);
    const pasivoCirculante = proveedores + documentosPagar + gastosAcumulados + isrPorPagar + porcionCorrienteDeuda + dividendosPorPagar;

    const prestamoLargo = getAccountValue(accounts, 41, year);
    const bonos = getAccountValue(accounts, 4, year);
    const pasivoLargoPlazo = prestamoLargo + bonos;
    const totalPasivos = pasivoCirculante + pasivoLargoPlazo;

    const capitalComun = getAccountValue(accounts, 6, year);
    const capitalPagadoExceso = getAccountValue(accounts, 7, year);

    let retenidasInicio, dividendosDeclarados, retenidasCierre;
    if (year === 2024) {
        retenidasInicio = getAccountValue(accounts, 48, 2023);
        dividendosDeclarados = getAccountValue(accounts, 14, 2024);
        retenidasCierre = retenidasInicio + income.utilidadNeta - dividendosDeclarados;
    } else {
        retenidasInicio = getAccountValue(accounts, 48, 2024);
        dividendosDeclarados = getAccountValue(accounts, 14, 2025);
        retenidasCierre = retenidasInicio + income.utilidadNeta - dividendosDeclarados;
    }

    const capitalContable = capitalComun + capitalPagadoExceso + retenidasCierre;
    const totalPasivosCapital = totalPasivos + capitalContable;

    return {
        activoCirculante, caja, valoresNegociables, cxcNetas, cxcBrutas, estimacionCxc, inventarioTotal, pagosAnticipados,
        activoFijoNeto, activoFijoBruto, terrenos, edificios, maquinaria, equipoTransporte, mobiliario, depreciacionAcumulada,
        otrosActivosNetos, intangiblesBruto, amortAcumulada, inversionesLargoPlazo,
        totalActivos,
        pasivoCirculante, proveedores, documentosPagar, gastosAcumulados, isrPorPagar, porcionCorrienteDeuda, dividendosPorPagar,
        pasivoLargoPlazo, prestamoLargo, bonos,
        totalPasivos,
        capitalContable, capitalComun, capitalPagadoExceso, retenidasCierre, retenidasInicio, dividendosDeclarados,
        totalPasivosCapital,
        diferencia: totalActivos - totalPasivosCapital,
        incomeStatement: income
    };
}

/* ── Estado de flujo de efectivo (método indirecto) ───────────────────── */

function calcCashFlow(accounts, params) {
    const income2024 = calcIncomeStatement(accounts, params, 2024);
    const income2025 = calcIncomeStatement(accounts, params, 2025);
    const balance2024 = calcBalance(accounts, params, 2024);
    const balance2025 = calcBalance(accounts, params, 2025);

    function opFlow(year, income, balPrev, balCurr) {
        const dep = getAccountValue(accounts, 22, year);
        const amort = getAccountValue(accounts, 21, year);
        const deltaCartera = balCurr.cxcNetas - balPrev.cxcNetas;
        const deltaInventario = balCurr.inventarioTotal - balPrev.inventarioTotal;
        const deltaAnticipados = balCurr.pagosAnticipados - balPrev.pagosAnticipados;
        const deltaProveedores = balCurr.proveedores - balPrev.proveedores;
        const deltaGastosAcum = balCurr.gastosAcumulados - balPrev.gastosAcumulados;
        const deltaIsrPorPagar = balCurr.isrPorPagar - balPrev.isrPorPagar;

        const operacion = income.utilidadNeta + dep + amort - deltaCartera - deltaInventario - deltaAnticipados + deltaProveedores + deltaGastosAcum + deltaIsrPorPagar;

        return {
            utilidadNeta: income.utilidadNeta,
            depreciacion: dep,
            amortizacion: amort,
            deltaCartera,
            deltaInventario,
            deltaAnticipados,
            deltaProveedores,
            deltaGastosAcum,
            deltaIsrPorPagar,
            operacion
        };
    }

    function invFlow(balPrev, balCurr) {
        const compraFijos = balCurr.activoFijoBruto - balPrev.activoFijoBruto;
        const compraIntangibles = balCurr.intangiblesBruto - balPrev.intangiblesBruto;

        const deltaValoresNeg = balPrev.valoresNegociables - balCurr.valoresNegociables;
        const deltaInvLargo = balPrev.inversionesLargoPlazo - balCurr.inversionesLargoPlazo;

        const inversion = -compraFijos - compraIntangibles + deltaValoresNeg + deltaInvLargo;

        return {
            compraFijos,
            compraIntangibles,
            deltaValoresNeg,
            deltaInvLargo,
            inversion
        };
    }

    function finFlow(year, accounts, balPrev, balCurr) {
        const deltaDoc = balCurr.documentosPagar - balPrev.documentosPagar;
        const deltaPorcion = balCurr.porcionCorrienteDeuda - balPrev.porcionCorrienteDeuda;
        const deltaPrestamoLargo = balCurr.prestamoLargo - balPrev.prestamoLargo;
        const deltaBonos = balCurr.bonos - balPrev.bonos;
        const dividendosDeclarados = getAccountValue(accounts, 14, year);
        const divPorPagarInicio = balPrev.dividendosPorPagar;
        const divPorPagarFin = balCurr.dividendosPorPagar;
        const dividendosPagados = dividendosDeclarados + divPorPagarInicio - divPorPagarFin;

        const financiamiento = deltaDoc + deltaPorcion + deltaPrestamoLargo + deltaBonos - dividendosPagados;

        return {
            deltaDoc,
            deltaPorcion,
            deltaPrestamoLargo,
            deltaBonos,
            dividendosDeclarados,
            dividendosPagados,
            financiamiento
        };
    }

    const base2023 = {
        cxcNetas: getAccountValue(accounts, 10, 2023) - getAccountValue(accounts, 19, 2023),
        inventarioTotal: getAccountValue(accounts, 30, 2023) + getAccountValue(accounts, 31, 2023) + getAccountValue(accounts, 32, 2023),
        pagosAnticipados: getAccountValue(accounts, 24, 2023),
        proveedores: getAccountValue(accounts, 11, 2023),
        gastosAcumulados: getAccountValue(accounts, 23, 2023),
        isrPorPagar: getAccountValue(accounts, 28, 2023),
        activoFijoBruto: getAccountValue(accounts, 47, 2023) + getAccountValue(accounts, 17, 2023) + getAccountValue(accounts, 36, 2023) + getAccountValue(accounts, 18, 2023) + getAccountValue(accounts, 37, 2023),
        intangiblesBruto: getAccountValue(accounts, 1, 2023),
        valoresNegociables: getAccountValue(accounts, 49, 2023),
        inversionesLargoPlazo: getAccountValue(accounts, 33, 2023),
        documentosPagar: getAccountValue(accounts, 16, 2023),
        porcionCorrienteDeuda: getAccountValue(accounts, 40, 2023),
        prestamoLargo: getAccountValue(accounts, 41, 2023),
        bonos: getAccountValue(accounts, 4, 2023),
        dividendosPorPagar: getAccountValue(accounts, 15, 2023),
        caja: getAccountValue(accounts, 5, 2023)
    };

    function cerrarYear(op, inv, fin, cajaInicio, cajaFin) {
        const variacion = op.operacion + inv.inversion + fin.financiamiento;
        const flujoLibre = op.operacion - inv.compraFijos - fin.dividendosPagados;
        // Conciliación real: caja inicial + variación neta debe igualar la
        // caja final capturada en la balanza.
        const cajaEsperada = cajaInicio + variacion;
        return {
            op, inv, fin,
            variacion,
            cajaInicio,
            cajaFin,
            flujoLibre,
            conciliacionCaja: {
                esperado: cajaEsperada,
                capturado: cajaFin,
                diferencia: Math.abs(cajaEsperada - cajaFin)
            }
        };
    }

    return {
        2024: cerrarYear(
            opFlow(2024, income2024, base2023, balance2024),
            invFlow(base2023, balance2024),
            finFlow(2024, accounts, base2023, balance2024),
            base2023.caja, balance2024.caja),
        2025: cerrarYear(
            opFlow(2025, income2025, balance2024, balance2025),
            invFlow(balance2024, balance2025),
            finFlow(2025, accounts, balance2024, balance2025),
            balance2024.caja, balance2025.caja)
    };
}

/* ── Razones financieras ───────────────────────────────────────────────── */

/**
 * Calcula las 13 razones de un año.
 * Cada razón expone { value, ref, favorable, motivo }. `value` es null cuando
 * la razón no es calculable y `motivo` explica la causa.
 */
function calcRatios(accounts, params) {
    const income2024 = calcIncomeStatement(accounts, params, 2024);
    const income2025 = calcIncomeStatement(accounts, params, 2025);
    const balance2024 = calcBalance(accounts, params, 2024);
    const balance2025 = calcBalance(accounts, params, 2025);
    const ref = params.referencias;
    const dias = aNumero(params.dias_comerciales, 0);

    function razon(calc, refValor, favorable) {
        return {
            value: calc.valor,
            ref: refValor,
            favorable,
            motivo: calc.motivo
        };
    }

    function yearRatios(inc, bal, year) {
        const ventasNetas = inc.ventasNetas;
        const vnDiaria = divisionSegura(ventasNetas, dias, 'días comerciales en cero');
        const ppc = divisionSegura(bal.cxcNetas, vnDiaria.valor, vnDiaria.motivo || 'ventas netas no positivas');
        const intereses = inc.intereses;
        // El arrendamiento se toma del año evaluado: no puede inferirse del
        // importe de ventas (dos años pueden tener la misma venta bruta).
        const arrendamientos = getAccountValue(accounts, 3, year);
        const cargosFijos = intereses + arrendamientos;

        return {
            margenUtilidad: razon(divisionSegura(inc.utilidadNeta, ventasNetas, 'ventas netas en cero'),
                ref.margen_utilidad, 'mayor'),
            roa: razon(divisionSegura(inc.utilidadNeta, bal.totalActivos, 'total de activos en cero'),
                ref.roa, 'mayor'),
            roe: razon(divisionSegura(inc.utilidadNeta, bal.capitalContable, 'capital contable en cero'),
                ref.roe, 'mayor'),
            rotacionCxc: razon(divisionSegura(ventasNetas, bal.cxcNetas, 'cuentas por cobrar netas en cero'),
                ref.rotacion_cxc, 'mayor'),
            ppc: razon(ppc.valor !== null && ppc.valor < 0 ? { valor: null, motivo: 'ventas netas no positivas' } : ppc,
                ref.ppc, 'menor'),
            rotacionInventario: razon(divisionSegura(ventasNetas, bal.inventarioTotal, 'inventario total en cero'),
                ref.rotacion_inventario, 'mayor'),
            rotacionActivosFijos: razon(divisionSegura(ventasNetas, bal.activoFijoNeto, 'activos fijos netos en cero'),
                ref.rotacion_activos_fijos, 'mayor'),
            rotacionActivosTotales: razon(divisionSegura(ventasNetas, bal.totalActivos, 'total de activos en cero'),
                ref.rotacion_activos_totales, 'mayor'),
            razonCirculante: razon(divisionSegura(bal.activoCirculante, bal.pasivoCirculante, 'pasivo circulante en cero'),
                ref.razon_circulante, 'mayor'),
            razonRapida: razon(divisionSegura(bal.activoCirculante - bal.inventarioTotal, bal.pasivoCirculante, 'pasivo circulante en cero'),
                ref.razon_rapida, 'mayor'),
            deudasActivos: razon(divisionSegura(bal.totalPasivos, bal.totalActivos, 'total de activos en cero'),
                ref.deudas_a_activos, 'menor'),
            rotacionInteresGanado: razon(divisionSegura(inc.uaii, intereses, 'gastos por intereses en cero'),
                ref.rotacion_interes_ganado, 'mayor'),
            coberturaCargosFijos: razon(divisionSegura(inc.uaii + arrendamientos, cargosFijos, 'cargos fijos en cero'),
                ref.cobertura_cargos_fijos, 'mayor')
        };
    }

    return {
        2024: yearRatios(income2024, balance2024, 2024),
        2025: yearRatios(income2025, balance2025, 2025)
    };
}

/**
 * Semáforo de una razón contra su referencia de industria.
 * Un valor no calculable queda en «Sin datos» con la causa; jamás se marca
 * como favorable o desfavorable por un divisor en cero.
 */
function getStatus(value, ref, favorable, motivo) {
    if (!esNumero(value) || !esNumero(ref)) {
        return {
            key: 'nodata',
            class: 'status-nodata',
            text: 'Sin datos' + (motivo ? ` · ${motivo}` : '')
        };
    }
    if (Math.abs(value - ref) < 1e-9) return { key: 'igual', class: 'status-neutral', text: 'Igual a referencia' };
    if (favorable === 'mayor') {
        return value > ref ? { key: 'favorable', class: 'status-favorable', text: 'Favorable' } : { key: 'desfavorable', class: 'status-unfavorable', text: 'Desfavorable' };
    }
    return value < ref ? { key: 'favorable', class: 'status-favorable', text: 'Favorable' } : { key: 'desfavorable', class: 'status-unfavorable', text: 'Desfavorable' };
}

/* ── Sistema Du Pont ───────────────────────────────────────────────────── */

function calcDuPont(accounts, params) {
    const income2024 = calcIncomeStatement(accounts, params, 2024);
    const income2025 = calcIncomeStatement(accounts, params, 2025);
    const balance2024 = calcBalance(accounts, params, 2024);
    const balance2025 = calcBalance(accounts, params, 2025);

    function factors(inc, bal) {
        const m = divisionSegura(inc.utilidadNeta, inc.ventasNetas, 'ventas netas en cero');
        const t = divisionSegura(inc.ventasNetas, bal.totalActivos, 'total de activos en cero');
        const d = divisionSegura(bal.totalPasivos, bal.totalActivos, 'total de activos en cero');
        // L = 1 / (1 - d) equivale a total de activos / capital contable.
        const L = divisionSegura(bal.totalActivos, bal.capitalContable, 'capital contable en cero');
        const roa = (m.valor !== null && t.valor !== null) ? m.valor * t.valor : null;
        const roe = (roa !== null && L.valor !== null) ? roa * L.valor : null;
        return { m: m.valor, t: t.valor, d: d.valor, L: L.valor, roa, roe, motivo: m.motivo || t.motivo || L.motivo };
    }

    const f24 = factors(income2024, balance2024);
    const f25 = factors(income2025, balance2025);

    // Reparto de la variación del ROE: margen → rotación → apalancamiento.
    const aporteMargen = (f25.m !== null && f24.t !== null && f24.L !== null)
        ? (f25.m - f24.m) * f24.t * f24.L : null;
    const aporteRotacion = (f25.m !== null && f24.t !== null && f25.t !== null && f24.L !== null)
        ? f25.m * (f25.t - f24.t) * f24.L : null;
    const aporteApalancamiento = (f25.m !== null && f25.t !== null && f24.L !== null && f25.L !== null)
        ? f25.m * f25.t * (f25.L - f24.L) : null;
    const variacionTotal = (f25.roe !== null && f24.roe !== null) ? f25.roe - f24.roe : null;

    return {
        2024: f24,
        2025: f25,
        aportes: {
            margen: aporteMargen,
            rotacion: aporteRotacion,
            apalancamiento: aporteApalancamiento,
            total: variacionTotal
        }
    };
}

/* ── Indicadores complementarios ───────────────────────────────────────── */

function calcIndicators(accounts, params) {
    const income2024 = calcIncomeStatement(accounts, params, 2024);
    const income2025 = calcIncomeStatement(accounts, params, 2025);
    const balance2024 = calcBalance(accounts, params, 2024);
    const balance2025 = calcBalance(accounts, params, 2025);
    const cashflow = calcCashFlow(accounts, params);

    const acciones = aNumero(params.acciones, 0);
    const dias = aNumero(params.dias_comerciales, 0);
    const tasaIsr = aNumero(params.isr, 0);

    // a. Escudo fiscal
    const dep2025 = getAccountValue(accounts, 22, 2025);
    const amort2025 = getAccountValue(accounts, 21, 2025);
    const escudoDep = dep2025 * tasaIsr;
    const escudoAmort = amort2025 * tasaIsr;
    const escudoTotal = escudoDep + escudoAmort;

    // b. Costo después de ISR
    const intereses2025 = income2025.intereses;
    const arrendamientos2025 = getAccountValue(accounts, 3, 2025);
    const interesesAfter = intereses2025 * (1 - tasaIsr);
    const arrendamientosAfter = arrendamientos2025 * (1 - tasaIsr);

    // c. Valor en libros, UPA, dividendo, P/U
    const valorLibro2024 = divisionSegura(balance2024.capitalContable, acciones, 'acciones comunes en cero');
    const valorLibro2025 = divisionSegura(balance2025.capitalContable, acciones, 'acciones comunes en cero');
    const upa2024 = divisionSegura(income2024.utilidadNeta, acciones, 'acciones comunes en cero');
    const upa2025 = divisionSegura(income2025.utilidadNeta, acciones, 'acciones comunes en cero');
    const divPorAccion2024 = divisionSegura(getAccountValue(accounts, 14, 2024), acciones, 'acciones comunes en cero');
    const divPorAccion2025 = divisionSegura(getAccountValue(accounts, 14, 2025), acciones, 'acciones comunes en cero');

    // El precio de mercado es opcional: se omite cuando no hay dato.
    const precio2024 = aNumero(params.precio_mercado_2024, null);
    const precio2025 = aNumero(params.precio_mercado_2025, null);
    const pu2024 = divisionSegura(precio2024, upa2024.valor, 'utilidad por acción en cero');
    const pu2025 = divisionSegura(precio2025, upa2025.valor, 'utilidad por acción en cero');
    const puDisponible2024 = esNumero(precio2024) && precio2024 > 0 && pu2024.valor !== null;
    const puDisponible2025 = esNumero(precio2025) && precio2025 > 0 && pu2025.valor !== null;

    // d. Conciliación ventas por producto
    const garrafonesTotal = aNumero(params.productos.garrafones.unidades, 0) * aNumero(params.productos.garrafones.precio, 0);
    const cubetasTotal = aNumero(params.productos.cubetas.unidades, 0) * aNumero(params.productos.cubetas.precio, 0);
    const ventaBrutaProductos = garrafonesTotal + cubetasTotal;
    const diffVentas = ventaBrutaProductos - income2025.ventasBrutas;

    // e. Utilidad neta vs flujo de operación
    const flujoOp2024 = cashflow[2024].op.operacion;
    const flujoOp2025 = cashflow[2025].op.operacion;

    // g. Costo política de crédito
    const vnDiaria = divisionSegura(income2025.ventasNetas, dias, 'días comerciales en cero');
    const ppcReal = divisionSegura(balance2025.cxcNetas, vnDiaria.valor, vnDiaria.motivo || 'ventas netas no positivas');
    const carteraA45Calc = divisionSegura(income2025.ventasNetas * aNumero(params.referencias.ppc, 0), dias, 'días comerciales en cero');
    const carteraA45 = carteraA45Calc.valor;
    const capitalInmovilizado = carteraA45 === null ? null : balance2025.cxcNetas - carteraA45;

    return {
        escudo: { dep: escudoDep, amort: escudoAmort, total: escudoTotal },
        costoAfterIsr: { intereses: interesesAfter, arrendamientos: arrendamientosAfter },
        valoresAccion: {
            2024: {
                valorLibro: valorLibro2024.valor, valorLibroMotivo: valorLibro2024.motivo,
                upa: upa2024.valor, upaMotivo: upa2024.motivo,
                divPorAccion: divPorAccion2024.valor, divPorAccionMotivo: divPorAccion2024.motivo,
                pu: puDisponible2024 ? pu2024.valor : null,
                puMotivo: puDisponible2024 ? null : (esNumero(precio2024) ? pu2024.motivo : 'falta precio de mercado')
            },
            2025: {
                valorLibro: valorLibro2025.valor, valorLibroMotivo: valorLibro2025.motivo,
                upa: upa2025.valor, upaMotivo: upa2025.motivo,
                divPorAccion: divPorAccion2025.valor, divPorAccionMotivo: divPorAccion2025.motivo,
                pu: puDisponible2025 ? pu2025.valor : null,
                puMotivo: puDisponible2025 ? null : (esNumero(precio2025) ? pu2025.motivo : 'falta precio de mercado')
            }
        },
        ventasProducto: { garrafones: garrafonesTotal, cubetas: cubetasTotal, total: ventaBrutaProductos, diff: diffVentas },
        utilidadVsFlujo: {
            2024: { utilidad: income2024.utilidadNeta, flujo: flujoOp2024, diferencia: flujoOp2024 - income2024.utilidadNeta },
            2025: { utilidad: income2025.utilidadNeta, flujo: flujoOp2025, diferencia: flujoOp2025 - income2025.utilidadNeta }
        },
        costoCredito: { ppcReal: ppcReal.valor, ppcRealMotivo: ppcReal.motivo, carteraA45, capitalInmovilizado }
    };
}

/* ── Validación de integridad ─────────────────────────────────────────── */

/**
 * Conciliación de caja: el saldo inicial más la variación neta de los tres
 * flujos debe producir exactamente el saldo final capturado en la balanza.
 * Es el control que detecta una captura inconsistente (por ejemplo, una
 * caja 2025 que no se corresponde con los flujos del mismo año).
 */
function conciliarCaja(cashflow, year) {
    const cf = cashflow[year];
    return cf.conciliacionCaja;
}

function validate(accounts, params) {
    const debe2025 = accounts.reduce((sum, a) => sum + aNumero(a.debe_2025, 0), 0);
    const haber2025 = accounts.reduce((sum, a) => sum + aNumero(a.haber_2025, 0), 0);
    const balanzaDiff = Math.abs(debe2025 - haber2025);

    const balance2025 = calcBalance(accounts, params, 2025);
    const balanceDiff = Math.abs(balance2025.diferencia);

    const income2025 = calcIncomeStatement(accounts, params, 2025);
    const isrDiff = Math.abs(income2025.isr - getAccountValue(accounts, 27, 2025));

    const indicators = calcIndicators(accounts, params);
    const ventasDiff = Math.abs(indicators.ventasProducto.diff);

    const cashflow = calcCashFlow(accounts, params);
    const caja2024 = conciliarCaja(cashflow, 2024);
    const caja2025 = conciliarCaja(cashflow, 2025);
    const cajaDiff = Math.max(caja2024.diferencia, caja2025.diferencia);

    const alerts = [];
    if (balanzaDiff > 0.005) alerts.push({ type: 'danger', message: `Balanza 2025 descuadrada: Debe ${fmtMoney(debe2025)} ≠ Haber ${fmtMoney(haber2025)}. Diferencia: ${fmtMoney(balanzaDiff)}` });
    if (balanceDiff > 0.005) alerts.push({ type: 'danger', message: `Balance 2025 descuadrado: Activos ≠ Pasivos + Capital. Diferencia: ${fmtMoney(balanceDiff)}` });
    if (isrDiff > 0.005) alerts.push({ type: 'warning', message: `ISR calculado (${fmtMoney(income2025.isr)}) difiere de cuenta 27 (${fmtMoney(getAccountValue(accounts, 27, 2025))}). Diferencia: ${fmtMoney(isrDiff)}` });
    if (ventasDiff > 0.005) alerts.push({ type: 'warning', message: `Ventas por producto (${fmtMoney(indicators.ventasProducto.total)}) difieren de ventas brutas (${fmtMoney(income2025.ventasBrutas)}). Diferencia: ${fmtMoney(ventasDiff)}` });
    if (caja2025.diferencia > 0.005) alerts.push({ type: 'danger', message: `Caja 2025 descuadrada: caja inicial ${fmtMoney(cashflow[2025].cajaInicio)} + variación ${fmtMoney(cashflow[2025].variacion)} = ${fmtMoney(caja2025.esperado)}, pero la balanza reporta ${fmtMoney(caja2025.capturado)}. Diferencia: ${fmtMoney(caja2025.diferencia)}` });
    if (caja2024.diferencia > 0.005) alerts.push({ type: 'danger', message: `Caja 2024 descuadrada: caja inicial ${fmtMoney(cashflow[2024].cajaInicio)} + variación ${fmtMoney(cashflow[2024].variacion)} = ${fmtMoney(caja2024.esperado)}, pero la balanza reporta ${fmtMoney(caja2024.capturado)}. Diferencia: ${fmtMoney(caja2024.diferencia)}` });

    if (alerts.length === 0) alerts.push({ type: 'success', message: 'Todos los controles de validación coinciden con el caso base.' });

    return {
        debe2025, haber2025, balanzaDiff,
        balanceDiff, isrDiff, ventasDiff, cajaDiff,
        caja2024, caja2025,
        alerts
    };
}
