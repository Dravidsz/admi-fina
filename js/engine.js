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
    return valorCuenta(acc, year);
}

/**
 * Importe de una cuenta (no de su id) en su lado natural para el año.
 * En 2023 y 2024 el importe es el saldo de cierre; en 2025 es el movimiento
 * del lado natural de la cuenta (Debe si es de naturaleza D, Haber si es H).
 */
function valorCuenta(acc, year) {
    if (!acc) return 0;
    if (year === 2023) return aNumero(acc.saldo_2023, 0);
    if (year === 2024) return aNumero(acc.saldo_2024, 0);
    if (year === 2025) {
        if (acc.naturaleza === 'D') return aNumero(acc.debe_2025, 0);
        return aNumero(acc.haber_2025, 0);
    }
    return 0;
}

/**
 * Suma de una línea de los estados financieros.
 *
 * Toda cuenta sabe en qué línea se suma (acc.linea) y con qué signo
 * (acc.signo). Sumar por línea es lo que permite que una cuenta agregada
 * por el usuario entre sola en el estado que le corresponde: el motor no
 * conoce ids sueltos, conoce líneas.
 */
function sumaLinea(accounts, lineaId, year) {
    return accounts.reduce((suma, acc) => {
        if (!acc || acc.linea !== lineaId) return suma;
        return suma + (acc.signo === -1 ? -1 : 1) * valorCuenta(acc, year);
    }, 0);
}

/**
 * Cuentas que suman en una línea, en el orden en que están registradas.
 * Se usa para detallar los gastos de operación del estado de resultados.
 */
function cuentasDeLinea(accounts, lineaId) {
    return accounts.filter(acc => acc && acc.linea === lineaId);
}

/* ── Estado de resultados ─────────────────────────────────────────────── */

function calcIncomeStatement(accounts, params, year) {
    // Una sola lectura por línea. En 2023 el caso no aporta movimientos de
    // resultados: todas las cuentas de resultado devuelven cero y el estado
    // de resultados de 2023 queda vacío, sin arrastre de 2025.
    const leer = linea => sumaLinea(accounts, linea, year);

    const ventasBrutas = leer('r_ventas');
    const devoluciones = leer('r_devoluciones');
    const costoMateriales = leer('r_costo_materiales');
    const manoObra = leer('r_mano_obra');
    const cif = leer('r_cif');
    const ingresosFinancieros = leer('r_ingresos_financieros');
    const intereses = leer('r_intereses');
    const perdidasExtra = leer('r_perdidas_extra');

    const ventasNetas = ventasBrutas - devoluciones;
    const costoVentas = costoMateriales + manoObra + cif + leer('r_costo_ventas');

    let gastosOperativos = 0;
    LINEAS_GASTOS_OPERATIVOS.forEach(linea => {
        gastosOperativos += leer(linea);
    });

    const utilidadBruta = ventasNetas - costoVentas;
    const uaii = utilidadBruta - gastosOperativos;
    const uai = uaii + ingresosFinancieros - intereses - perdidasExtra;

    // El impuesto se registra al centavo; la utilidad neta descuenta el ISR
    // una sola vez, sobre la base ya redondeada.
    const isr = redondear(Math.max(0, uai * aNumero(params.isr, 0)), DECIMALES_MONEDA);
    const utilidadNeta = uai - isr;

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
        detalleGastos: LINEAS_GASTOS_OPERATIVOS.reduce((lista, linea) => {
            cuentasDeLinea(accounts, linea).forEach(acc => {
                lista.push({ id: acc.id, nombre: acc.cuenta, valor: valorCuenta(acc, year) });
            });
            return lista;
        }, []).sort((a, b) => a.id - b.id),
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

    // El balance se arma por líneas: cada partida suma las cuentas que la
    // declaran. Una cuenta nueva aparece en el estado en cuanto se le
    // asigna su línea, sin que el motor necesite conocerla por id.
    const L = linea => sumaLinea(accounts, linea, year);

    const caja = L('caja');
    const valoresNegociables = L('valores_negociables');
    const cxcBrutas = L('cxc');
    const estimacionCxc = -L('estimacion_cxc');        // magnitud positiva de la correctora
    const cxcNetas = cxcBrutas - estimacionCxc;
    const inventarioTotal = L('inventario');
    const pagosAnticipados = L('anticipados');
    const activoCirculante = caja + valoresNegociables + cxcNetas + inventarioTotal + pagosAnticipados;

    const terrenos = L('terrenos');
    const edificios = L('edificios');
    const maquinaria = L('maquinaria');
    const equipoTransporte = L('equipo_transporte');
    const mobiliario = L('mobiliario');
    const activoFijoBruto = terrenos + edificios + maquinaria + equipoTransporte + mobiliario + L('activo_fijo');
    const depreciacionAcumulada = -L('depreciacion_acumulada');   // magnitud positiva
    const activoFijoNeto = activoFijoBruto - depreciacionAcumulada;

    const intangiblesBruto = L('intangibles');
    const amortAcumulada = -L('amortizacion_acumulada');           // magnitud positiva
    const inversionesLargoPlazo = L('inversiones');
    const otrosActivosNetos = intangiblesBruto - amortAcumulada + inversionesLargoPlazo;

    const totalActivos = activoCirculante + activoFijoNeto + otrosActivosNetos;

    const proveedores = L('proveedores');
    const documentosPagar = L('documentos_pagar');
    const gastosAcumulados = L('gastos_acumulados');
    const isrPorPagar = L('isr_por_pagar');
    const porcionCorrienteDeuda = L('porcion_corriente');
    const dividendosPorPagar = L('dividendos_por_pagar');
    const pasivoCirculante = proveedores + documentosPagar + gastosAcumulados + isrPorPagar + porcionCorrienteDeuda + dividendosPorPagar;

    const prestamoLargo = L('prestamo_largo');
    const bonos = L('bonos');
    const pasivoLargoPlazo = prestamoLargo + bonos;
    const totalPasivos = pasivoCirculante + pasivoLargoPlazo;

    const capitalComun = L('capital_comun');
    const capitalPagadoExceso = L('capital_exceso');

    let retenidasInicio, dividendosDeclarados, retenidasCierre;
    if (year === 2023) {
        // En 2023 el caso sólo aporta saldos de balance: no hay movimientos de
        // resultados ni dividendos con los que derivar el cierre. El saldo de
        // utilidades retenidas de 2023 es el capturado en la balanza y el
        // saldo de apertura es desconocido (el caso empieza en 2023).
        retenidasInicio = null;
        dividendosDeclarados = 0;
        retenidasCierre = L('retenidas');
    } else {
        retenidasInicio = sumaLinea(accounts, 'retenidas', year - 1);
        dividendosDeclarados = L('r_dividendos');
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
        const dep = sumaLinea(accounts, 'r_depreciacion', year);
        const amort = sumaLinea(accounts, 'r_amortizacion', year);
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
            // Signo del estado de flujo: el efecto sobre el efectivo. Los
            // activos corrientes se restan (saldo inicial menos final) y los
            // pasivos operativos se suman (saldo final menos inicial), tal
            // como los presenta la especificación del parcial.
            efectoCartera: -deltaCartera,
            efectoInventario: -deltaInventario,
            efectoAnticipados: -deltaAnticipados,
            efectoProveedores: deltaProveedores,
            efectoGastosAcum: deltaGastosAcum,
            efectoIsrPorPagar: deltaIsrPorPagar,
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
        const dividendosDeclarados = sumaLinea(accounts, 'r_dividendos', year);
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

    // El balance de 2023 es la base de comparación: se calcula con el mismo
    // motor que los años siguientes, de modo que una cuenta agregada por el
    // usuario también entra en la variación del flujo.
    const bal2023 = calcBalance(accounts, params, 2023);
    const base2023 = {
        cxcNetas: bal2023.cxcNetas,
        inventarioTotal: bal2023.inventarioTotal,
        pagosAnticipados: bal2023.pagosAnticipados,
        proveedores: bal2023.proveedores,
        gastosAcumulados: bal2023.gastosAcumulados,
        isrPorPagar: bal2023.isrPorPagar,
        activoFijoBruto: bal2023.activoFijoBruto,
        intangiblesBruto: bal2023.intangiblesBruto,
        valoresNegociables: bal2023.valoresNegociables,
        inversionesLargoPlazo: bal2023.inversionesLargoPlazo,
        documentosPagar: bal2023.documentosPagar,
        porcionCorrienteDeuda: bal2023.porcionCorrienteDeuda,
        prestamoLargo: bal2023.prestamoLargo,
        bonos: bal2023.bonos,
        dividendosPorPagar: bal2023.dividendosPorPagar,
        caja: bal2023.caja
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
    const dep2025 = sumaLinea(accounts, 'r_depreciacion', 2025);
    const amort2025 = sumaLinea(accounts, 'r_amortizacion', 2025);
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
    const divPorAccion2024 = divisionSegura(sumaLinea(accounts, 'r_dividendos', 2024), acciones, 'acciones comunes en cero');
    const divPorAccion2025 = divisionSegura(sumaLinea(accounts, 'r_dividendos', 2025), acciones, 'acciones comunes en cero');

    // El precio de mercado es opcional: se omite cuando no hay dato.
    const precio2024 = aNumero(params.precio_mercado_2024, null);
    const precio2025 = aNumero(params.precio_mercado_2025, null);
    const pu2024 = divisionSegura(precio2024, upa2024.valor, 'utilidad por acción en cero');
    const pu2025 = divisionSegura(precio2025, upa2025.valor, 'utilidad por acción en cero');
    const puDisponible2024 = esNumero(precio2024) && precio2024 > 0 && pu2024.valor !== null;
    const puDisponible2025 = esNumero(precio2025) && precio2025 > 0 && pu2025.valor !== null;

    // e. Utilidad neta vs flujo de operación
    const flujoOp2024 = cashflow[2024].op.operacion;
    const flujoOp2025 = cashflow[2025].op.operacion;

    // a. Escudo fiscal: escenario con los gastos registrados y sin
    // depreciación ni amortización. El escenario mantiene iguales las
    // variaciones del capital de trabajo, incluida la del ISR por pagar.
    const depAmort2025 = dep2025 + amort2025;
    const uaiEscenario = income2025.uai + depAmort2025;
    const isrEscenario = redondear(Math.max(0, uaiEscenario * tasaIsr), DECIMALES_MONEDA);
    const unEscenario = uaiEscenario - isrEscenario;
    const ajusteCapitalTrabajo = flujoOp2025 - income2025.utilidadNeta - depAmort2025;
    const flujoEscenario = unEscenario + ajusteCapitalTrabajo;

    // d. Conciliación ventas por producto
    const garrafonesTotal = aNumero(params.productos.garrafones.unidades, 0) * aNumero(params.productos.garrafones.precio, 0);
    const cubetasTotal = aNumero(params.productos.cubetas.unidades, 0) * aNumero(params.productos.cubetas.precio, 0);
    const ventaBrutaProductos = garrafonesTotal + cubetasTotal;
    const diffVentas = ventaBrutaProductos - income2025.ventasBrutas;
    const participacion = total => (ventaBrutaProductos === 0 ? null : (total / ventaBrutaProductos) * 100);

    // e (continuación). Los ajustes del capital de trabajo, con el signo que
    // tienen en el estado de flujo: negativo es uso de efectivo.
    function ajustesCapitalTrabajo(year) {
        const op = cashflow[year].op;
        return [
            { nombre: 'Inventarios', valor: -op.deltaInventario },
            { nombre: 'Cuentas por cobrar netas', valor: -op.deltaCartera },
            { nombre: 'Pagos anticipados', valor: -op.deltaAnticipados },
            { nombre: 'Proveedores', valor: op.deltaProveedores },
            { nombre: 'Gastos acumulados por pagar', valor: op.deltaGastosAcum },
            { nombre: 'ISR por pagar', valor: op.deltaIsrPorPagar }
        ].sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor));
    }

    // g. Costo política de crédito
    const vnDiaria = divisionSegura(income2025.ventasNetas, dias, 'días comerciales en cero');
    const ppcReal = divisionSegura(balance2025.cxcNetas, vnDiaria.valor, vnDiaria.motivo || 'ventas netas no positivas');
    const carteraA45Calc = divisionSegura(income2025.ventasNetas * aNumero(params.referencias.ppc, 0), dias, 'días comerciales en cero');
    const carteraA45 = carteraA45Calc.valor;
    const capitalInmovilizado = carteraA45 === null ? null : balance2025.cxcNetas - carteraA45;

    return {
        escudo: {
            dep: escudoDep,
            amort: escudoAmort,
            total: escudoTotal,
            gastoSinEfectivo: depAmort2025,
            escenario: {
                conGastos: {
                    uai: income2025.uai,
                    isr: income2025.isr,
                    utilidadNeta: income2025.utilidadNeta,
                    depAmort: depAmort2025,
                    ajusteCapitalTrabajo,
                    flujo: flujoOp2025
                },
                sinGastos: {
                    uai: uaiEscenario,
                    isr: isrEscenario,
                    utilidadNeta: unEscenario,
                    depAmort: 0,
                    ajusteCapitalTrabajo,
                    flujo: flujoEscenario
                }
            }
        },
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
        ventasProducto: {
            garrafones: garrafonesTotal,
            cubetas: cubetasTotal,
            total: ventaBrutaProductos,
            diff: diffVentas,
            participacion: {
                garrafones: participacion(garrafonesTotal),
                cubetas: participacion(cubetasTotal)
            }
        },
        utilidadVsFlujo: {
            2024: {
                utilidad: income2024.utilidadNeta,
                flujo: flujoOp2024,
                diferencia: flujoOp2024 - income2024.utilidadNeta,
                ajustes: ajustesCapitalTrabajo(2024)
            },
            2025: {
                utilidad: income2025.utilidadNeta,
                flujo: flujoOp2025,
                diferencia: flujoOp2025 - income2025.utilidadNeta,
                ajustes: ajustesCapitalTrabajo(2025)
            }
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

/**
 * Controles de carga de la base 2023 (especificación del parcial): los
 * aggregates que el caso debe producir con la captura de referencia.
 * Se comparan con lo capturado para avisar cuando la base ya no es la del
 * caso, sin tratar la diferencia como un descuadre contable.
 */
const CONTROLES_BASE_2023 = {
    activoCirculante: 2541000,
    activoFijoNeto: 3730000,
    otrosActivosNetos: 460000,
    totalActivos: 6731000,
    totalPasivos: 3630000,
    capitalContable: 3101000
};

/**
 * Análisis horizontal y vertical por cuenta.
 * Para cada una de las cuentas devuelve el importe de 2024 y 2025 con el
 * signo del estado (las correctoras y las deducciones del resultado van en
 * negativo), el cambio absoluto, el cambio porcentual y la participación
 * vertical: sobre las ventas netas del año para las cuentas de resultado y
 * sobre el total de activos para las cuentas de balance.
 */
function calcHorizontalVertical(accounts, params) {
    const inc24 = calcIncomeStatement(accounts, params, 2024);
    const inc25 = calcIncomeStatement(accounts, params, 2025);
    const bal24 = calcBalance(accounts, params, 2024);
    const bal25 = calcBalance(accounts, params, 2025);

    function porcentaje(base, valor) {
        if (!esNumero(base) || base === 0) return null;
        if (!esNumero(valor)) return null;
        return (valor / base) * 100;
    }

    const filas = [];
    accounts.forEach(acc => {
        const id = acc.id;
        const linea = lineaPorId(acc.linea);
        // El signo del estado: las correctoras y las acumuladoras restan por
        // su propio signo, y las deducciones del resultado restan por la
        // línea a la que pertenecen.
        const signo = (acc.signo === -1 ? -1 : 1) * (linea.resta ? -1 : 1);
        // La línea de utilidades retenidas guarda el saldo de apertura de
        // 2025: en el análisis horizontal se muestra el saldo de cierre.
        const valor = year => (acc.linea === 'retenidas' && year === 2025)
            ? bal25.retenidasCierre
            : signo * valorCuenta(acc, year);
        const v24 = valor(2024);
        const v25 = valor(2025);
        const delta = v25 - v24;
        // El cambio porcentual conserva el signo del estado: en una cuenta
        // correctora, un aumento de la magnitud aparece como crecimiento.
        const pctCambio = (esNumero(v24) && v24 !== 0) ? (delta / v24) * 100 : null;
        const esResultado = linea.tipo === 'resultado';
        const base24 = esResultado ? inc24.ventasNetas : bal24.totalActivos;
        const base25 = esResultado ? inc25.ventasNetas : bal25.totalActivos;

        filas.push({
            id,
            cuenta: acc.cuenta,
            grupo: acc.grupo,
            linea: acc.linea,
            naturaleza: acc.naturaleza,
            tipo: esResultado ? 'resultado' : 'balance',
            v24,
            v25,
            delta,
            pctCambio,
            pctVertical24: porcentaje(base24, v24),
            pctVertical25: porcentaje(base25, v25),
            baseVertical: esResultado ? 'Ventas netas' : 'Total de activos'
        });
    });

    return { filas, inc24, inc25, bal24, bal25 };
}

function validate(accounts, params) {
    const debe2025 = accounts.reduce((sum, a) => sum + aNumero(a.debe_2025, 0), 0);
    const haber2025 = accounts.reduce((sum, a) => sum + aNumero(a.haber_2025, 0), 0);
    const balanzaDiff = Math.abs(debe2025 - haber2025);

    const balance2025 = calcBalance(accounts, params, 2025);
    const balanceDiff = Math.abs(balance2025.diferencia);

    // El balance de 2024 y el de 2023 también son identidades contables:
    // si un saldo del año anterior quedó mal capturado, aquí se ve.
    const balance2024 = calcBalance(accounts, params, 2024);
    const balanceDiff2024 = Math.abs(balance2024.diferencia);
    const balance2023 = calcBalance(accounts, params, 2023);
    const balanceDiff2023 = Math.abs(balance2023.diferencia);

    // Base 2023: aggregates calculados frente a los controles de carga.
    const base2023 = {
        activoCirculante: balance2023.activoCirculante,
        activoFijoNeto: balance2023.activoFijoNeto,
        otrosActivosNetos: balance2023.otrosActivosNetos,
        totalActivos: balance2023.totalActivos,
        totalPasivos: balance2023.totalPasivos,
        capitalContable: balance2023.capitalContable
    };
    base2023.diferencias = Object.keys(CONTROLES_BASE_2023)
        .map(concepto => ({
            concepto,
            calculado: base2023[concepto],
            esperado: CONTROLES_BASE_2023[concepto],
            diferencia: Math.abs(base2023[concepto] - CONTROLES_BASE_2023[concepto])
        }))
        .filter(d => d.diferencia > 0.005);

    const income2025 = calcIncomeStatement(accounts, params, 2025);
    const isrCapturado = sumaLinea(accounts, 'r_isr', 2025);
    const isrDiff = Math.abs(income2025.isr - isrCapturado);

    // Cuentas sin línea: existen en la captura pero no suman en ningún
    // estado. Es el aviso que evita que un importe «desaparezca».
    const sinLinea = accounts.filter(a => !a.linea || a.linea === 'sin_definir');

    const indicators = calcIndicators(accounts, params);
    const ventasDiff = Math.abs(indicators.ventasProducto.diff);

    const cashflow = calcCashFlow(accounts, params);
    const caja2024 = conciliarCaja(cashflow, 2024);
    const caja2025 = conciliarCaja(cashflow, 2025);
    const cajaDiff = Math.max(caja2024.diferencia, caja2025.diferencia);

    const alerts = [];
    if (balanzaDiff > 0.005) alerts.push({ type: 'danger', message: `Balanza 2025 descuadrada: Debe ${fmtMoney(debe2025)} ≠ Haber ${fmtMoney(haber2025)}. Diferencia: ${fmtMoney(balanzaDiff)}` });
    if (balanceDiff > 0.005) alerts.push({ type: 'danger', message: `Balance 2025 descuadrado: Activos ≠ Pasivos + Capital. Diferencia: ${fmtMoney(balanceDiff)}` });
    if (balanceDiff2024 > 0.005) alerts.push({ type: 'danger', message: `Balance 2024 descuadrado: Activos ≠ Pasivos + Capital. Diferencia: ${fmtMoney(balanceDiff2024)}` });
    if (balanceDiff2023 > 0.005) alerts.push({ type: 'danger', message: `Balance 2023 descuadrado: Activos ≠ Pasivos + Capital. Diferencia: ${fmtMoney(balanceDiff2023)}` });
    if (base2023.diferencias.length > 0) {
        const detalle = base2023.diferencias.map(d => `${d.concepto}: ${fmtMoney(d.calculado)} (esperado ${fmtMoney(d.esperado)})`).join('; ');
        alerts.push({ type: 'warning', message: `La base 2023 ya no coincide con los controles de carga del caso — ${detalle}` });
    }
    if (isrDiff > 0.005) alerts.push({ type: 'warning', message: `ISR calculado (${fmtMoney(income2025.isr)}) difiere del ISR capturado (${fmtMoney(isrCapturado)}). Diferencia: ${fmtMoney(isrDiff)}` });
    if (sinLinea.length > 0) {
        const detalle = sinLinea.map(a => `${a.id}. ${a.cuenta}`).join(', ');
        alerts.push({ type: 'warning', message: `${sinLinea.length === 1 ? 'La cuenta' : 'Las cuentas'} ${detalle} no tiene línea asignada: sus importes no suman en ningún estado.` });
    }
    if (ventasDiff > 0.005) alerts.push({ type: 'warning', message: `Ventas por producto (${fmtMoney(indicators.ventasProducto.total)}) difieren de ventas brutas (${fmtMoney(income2025.ventasBrutas)}). Diferencia: ${fmtMoney(ventasDiff)}` });
    if (caja2025.diferencia > 0.005) alerts.push({ type: 'danger', message: `Caja 2025 descuadrada: caja inicial ${fmtMoney(cashflow[2025].cajaInicio)} + variación ${fmtMoney(cashflow[2025].variacion)} = ${fmtMoney(caja2025.esperado)}, pero la balanza reporta ${fmtMoney(caja2025.capturado)}. Diferencia: ${fmtMoney(caja2025.diferencia)}` });
    if (caja2024.diferencia > 0.005) alerts.push({ type: 'danger', message: `Caja 2024 descuadrada: caja inicial ${fmtMoney(cashflow[2024].cajaInicio)} + variación ${fmtMoney(cashflow[2024].variacion)} = ${fmtMoney(caja2024.esperado)}, pero la balanza reporta ${fmtMoney(caja2024.capturado)}. Diferencia: ${fmtMoney(caja2024.diferencia)}` });

    if (alerts.length === 0) alerts.push({ type: 'success', message: 'Todos los controles de validación coinciden con el caso base.' });

    return {
        debe2025, haber2025, balanzaDiff,
        balanceDiff, balanceDiff2024, balanceDiff2023,
        balanceTotales: {
            2024: { activos: balance2024.totalActivos, pasivosCapital: balance2024.totalPasivosCapital },
            2023: { activos: balance2023.totalActivos, pasivosCapital: balance2023.totalPasivosCapital }
        },
        isrDiff, ventasDiff, cajaDiff,
        caja2024, caja2025,
        base2023,
        sinLinea,
        alerts
    };
}

/* ── Asistente de descuadre ───────────────────────────────────────────── */

/**
 * Asistente de descuadre: dice QUÉ cuenta tocar y POR CUÁNTO.
 *
 * El validador detecta que las cifras no cuadran; este módulo propone la
 * contrapartida. Las cadenas están verificadas una por una contra el propio
 * validador del motor:
 *
 *   · Reclasificación entre cuentas de balance → la otra cuenta, en el
 *     mismo importe y en el lado contrario del Debe o del Haber.
 *   · Gasto o ingreso que mueve la utilidad → la cuenta de efectivo (o la
 *     contrapartida señalada) más la cadena del ISR: la cuenta 27 se
 *     recalcula y la cuenta 28 absorbe el efecto fiscal.
 *   · Gasto no monetario → la cuenta acumuladora (12 o 2) más la cadena
 *     del ISR, sin movimiento de efectivo.
 *
 * `edicion` describe el último cambio aplicado: { id, year, lado, delta }.
 * Sin `edicion` el asistente sólo puede informar de las diferencias.
 */
function sugerirContrapartidas(accounts, params, validacion, edicion) {
    const nombreCuenta = id => {
        const acc = accounts.find(a => a.id === id);
        return acc ? acc.cuenta : `Cuenta ${id}`;
    };
    const ladoCuenta = id => {
        const acc = accounts.find(a => a.id === id);
        return acc && acc.naturaleza === 'H' ? 'Haber' : 'Debe';
    };
    const inc = calcIncomeStatement(accounts, params, 2025);
    const tasa = aNumero(params.isr, 0);

    // La edición se devuelve con el nombre de la cuenta para que la interfaz
    // pueda nombrarla sin volver a buscarla.
    const edicionConNombre = edicion && edicion.id
        ? Object.assign({}, edicion, { cuenta: nombreCuenta(edicion.id) })
        : null;

    /**
     * Un paso es un movimiento a aplicar en el lado natural de la cuenta.
     * `delta` es el importe con signo: positivo aumenta, negativo reduce.
     */
    function paso(id, delta, estado, accion, year) {
        return {
            id,
            cuenta: nombreCuenta(id),
            lado: ladoCuenta(id),
            delta,
            estado,                                  // 'aplicado' | 'pendiente'
            year: year || 2025,
            accion: accion || (delta >= 0
                ? `Aumenta ${fmtMoney(Math.abs(delta))} en ${ladoCuenta(id)}`
                : `Reduce ${fmtMoney(Math.abs(delta))} en ${ladoCuenta(id)}`)
        };
    }

    const sugerencias = [];

    if (!edicion || !esNumero(edicion.delta) || edicion.delta === 0) {
        // Sin edición conocida: sólo se informa de cada diferencia.
        if (validacion.balanceDiff > 0.005) {
            sugerencias.push({
                tipo: 'danger',
                titulo: `Balance 2025 descuadrado en ${fmtMoney(validacion.balanceDiff)}`,
                causa: 'Activos ≠ Pasivos + Capital. Ajusta en el mismo importe el activo o el pasivo/capital que explique el movimiento.',
                pasos: []
            });
        }
        if (validacion.isrDiff > 0.005) {
            sugerencias.push({
                tipo: 'warning',
                titulo: `Cuenta 27 desactualizada en ${fmtMoney(validacion.isrDiff)}`,
                causa: `El ISR calculado es ${fmtMoney(inc.isr)}. La cuenta 27 debe llevar ese importe.`,
                pasos: [paso(27, inc.isr - sumaLinea(accounts, 'r_isr', 2025), 'pendiente')]
            });
        }
        if (validacion.cajaDiff > 0.005) {
            sugerencias.push({
                tipo: 'danger',
                titulo: `Caja descuadrada en ${fmtMoney(validacion.cajaDiff)}`,
                causa: 'El saldo de caja y bancos no concilia con los tres flujos. Refleja el movimiento en la cuenta 5.',
                pasos: []
            });
        }
        if (validacion.ventasDiff > 0.005) {
            sugerencias.push({
                tipo: 'warning',
                titulo: `Ventas por producto descuadradas en ${fmtMoney(validacion.ventasDiff)}`,
                causa: 'Las unidades por precio no suman las ventas brutas de la cuenta 50. Actualiza el mix de productos.',
                pasos: []
            });
        }
        return { edicion: null, sugerencias };
    }

    const id = edicion.id;
    const delta = edicion.delta;
    const acc = accounts.find(a => a.id === id);
    const regla = REGLAS_CONTRAPARTIDA[id];

    if (!acc || !regla) {
        sugerencias.push({
            tipo: 'warning',
            titulo: `Cambio en ${acc ? acc.cuenta : `la cuenta ${id}`} por ${fmtMoney(Math.abs(delta))}`,
            causa: 'No hay una regla de contrapartida verificada para esta cuenta: revisa el Debe y el Haber y el balance del año.',
            pasos: [paso(id, delta, 'aplicado', null, edicion.year)]
        });
        return { edicion: edicionConNombre, sugerencias };
    }

    const clase = regla.clase;
    // Un movimiento en el Debe de una cuenta de resultado resta utilidad; en
    // el Haber la suma. Las cuentas correctoras no mueven el resultado.
    const esResultado = clase === 'gasto' || clase === 'ingreso' || clase === 'gasto_no_efectivo';
    const dUAI = esResultado ? delta * (acc.naturaleza === 'H' ? 1 : -1) : 0;
    const dISR = dUAI * tasa;

    // Un cambio en 2023 o 2024 no tiene cadena de contrapartida en 2025: el
    // efecto se propaga por el flujo del año y por las utilidades retenidas,
    // y el saldo de cierre del año llega como saldo de apertura del siguiente.
    if (edicion.year && edicion.year !== 2025) {
        const cadena = [paso(id, delta, 'aplicado', null, edicion.year)];
        if (regla.contraparte && regla.contraparte.id !== id) {
            cadena.push(paso(regla.contraparte.id, delta * regla.contraparte.signo, 'pendiente', null, edicion.year));
        }
        if (Math.abs(dISR) > 0.005) {
            cadena.push(paso(27, dISR, 'pendiente', 'Fija el ISR del periodo en el importe recalculado del año', edicion.year));
            cadena.push(paso(28, dISR, 'pendiente', null, edicion.year));
        }
        sugerencias.push({
            tipo: 'warning',
            titulo: `Cambio de ${edicion.year} en ${acc.cuenta} por ${fmtMoney(Math.abs(delta))}`,
            causa: `El efecto se propaga al cierre de utilidades retenidas de ${edicion.year} y al saldo de apertura de ${edicion.year + 1}. Ajusta la contrapartida del mismo año y revisa el año siguiente.`,
            pasos: cadena
        });
        return { edicion: edicionConNombre, sugerencias };
    }

    const pasos = [paso(id, delta, 'aplicado')];

    if (clase === 'gasto_no_efectivo') {
        // El gasto no monetario se compensa con su cuenta acumuladora y no
        // mueve el efectivo: sólo cambia el ISR.
        pasos.push(paso(regla.contraparte.id, delta * regla.contraparte.signo, 'pendiente'));
    } else if (clase === 'gasto' || clase === 'ingreso') {
        // Contrapartida en efectivo por el efecto del resultado antes de
        // impuestos; el efecto fiscal va por la cuenta 28.
        pasos.push(paso(5, dUAI, 'pendiente'));
    } else if (clase === 'dividendo') {
        // Los dividendos no mueven la utilidad: salen del efectivo o quedan
        // pendientes de pago.
        pasos.push(paso(regla.contraparte.id, delta * regla.contraparte.signo, 'pendiente'));
    } else if (clase === 'control') {
        // La cuenta 27 es un control: su importe es el ISR calculado.
        const nuevo = inc.isr;
        const ajuste = nuevo - sumaLinea(accounts, 'r_isr', 2025);
        pasos.push(paso(27, ajuste, 'pendiente', `Fija el ISR del periodo en ${fmtMoney(nuevo)}`));
        pasos.push(paso(28, ajuste, 'pendiente'));
    } else if (clase === 'retenidas') {
        sugerencias.push({
            tipo: 'warning',
            titulo: 'La cuenta 48 es el saldo de apertura de utilidades retenidas',
            causa: 'El cierre lo calcula el motor: apertura + utilidad neta − dividendos. Para moverlo hay que cambiar la utilidad neta o los dividendos decretados (cuenta 14).',
            pasos: [paso(id, delta, 'aplicado')]
        });
        return { edicion: edicionConNombre, sugerencias };
    } else if (regla.contraparte) {
        // Activo, pasivo o capital: la contrapartida es la otra cuenta, en el
        // mismo importe y en el lado contrario del Debe o del Haber.
        pasos.push(paso(regla.contraparte.id, delta * regla.contraparte.signo, 'pendiente'));
    }

    if (Math.abs(dISR) > 0.005 && clase !== 'control') {
        // Cadena del ISR: la cuenta 27 lleva el impuesto calculado y la 28
        // absorbe el efecto fiscal del resultado.
        pasos.push(paso(27, dISR, 'pendiente', `Fija el ISR del periodo en el importe recalculado (${fmtMoney(inc.isr)})`));
        pasos.push(paso(28, dISR, 'pendiente'));
    }

    // Alternativas coherentes: cuentas de naturaleza contraria (el signo se
    // mantiene y se compensa en la columna opuesta) o de la misma naturaleza
    // (el signo se invierte en la misma columna).
    const alternativas = (regla.candidatos || [])
        .filter(cid => cid !== id && (!regla.contraparte || cid !== regla.contraparte.id))
        .slice(0, 4)
        .map(cid => {
            const cacc = accounts.find(a => a.id === cid);
            const mismaNaturaleza = cacc && cacc.naturaleza === acc.naturaleza;
            const d = mismaNaturaleza ? -delta : delta;
            return {
                id: cid,
                cuenta: nombreCuenta(cid),
                lado: ladoCuenta(cid),
                delta: d,
                accion: d >= 0
                    ? `Aumenta ${fmtMoney(Math.abs(d))} en ${ladoCuenta(cid)}`
                    : `Reduce ${fmtMoney(Math.abs(d))} en ${ladoCuenta(cid)}`
            };
        });

    sugerencias.push({
        tipo: 'danger',
        titulo: `${acc.cuenta}: cambio de ${fmtMoney(Math.abs(delta))} en ${edicion.lado === 'debe' ? 'Debe' : (edicion.lado === 'haber' ? 'Haber' : 'saldo')}`,
        causa: dUAI !== 0
            ? `La utilidad antes de impuestos se mueve ${fmtMoney(Math.abs(dUAI))} y el ISR cambia en ${fmtMoney(Math.abs(dISR))}. Sin contrapartida las cifras no cuadran.`
            : 'El cambio no afecta la utilidad, pero sí el balance: necesita la contrapartida en la otra cuenta.',
        pasos,
        alternativas
    });

    return { edicion: edicionConNombre, sugerencias };
}
