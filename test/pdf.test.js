const fs = require('fs');
const vm = require('vm');
const path = require('path');

/* =========================================================================
   test/pdf.test.js — Los datos del parcial contra el aplicativo.

   Fuente de verdad: el PDF del examen
   «Parcial N°3 – Caso Industrias Plásticas Altamira, S.A.» (8 páginas).

   Las 50 cuentas de la balanza de comprobación 2025 (págs. 5-7) son la
   entrada del aplicativo. Este archivo fija esos datos y los resultados que
   el caso exige, de modo que cualquier cambio en el motor que los desplace
   se note aquí.

   Nota sobre la balanza de comprobación: el PDF alinea las columnas a la
   derecha y las leídas por coordenadas (bbox) confirman que la cuenta 16
   «Documentos por pagar» está en el Haber, como corresponde a un pasivo.
   ========================================================================= */

// Simular localStorage
const storage = {};
const localStorageMock = {
    getItem: (key) => storage[key] || null,
    setItem: (key, value) => { storage[key] = value; },
    removeItem: (key) => { delete storage[key]; }
};

const sandbox = {
    localStorage: localStorageMock,
    document: { addEventListener: () => {} },
    window: {},
    console,
    JSON,
    Math,
    parseFloat,
    parseInt,
    isNaN,
    Array,
    Object,
    String,
    Number,
    Date,
    RegExp,
    Error,
    Set,
    Map
};

const context = vm.createContext(sandbox);

function runFile(file) {
    const code = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    vm.runInContext(code, context);
}

runFile('js/format.js');
runFile('js/data.js');
runFile('js/engine.js');

const data = context.loadData();
const accounts = data.accounts;
const params = data.params;

function assertExact(actual, expected, message, tolerance = 0.005) {
    if (Math.abs(actual - expected) > tolerance) {
        console.error(`❌ ${message}: esperado ${expected}, obtenido ${actual}`);
        process.exitCode = 1;
    } else {
        console.log(`✓ ${message}: ${actual}`);
    }
}

function assertTrue(condicion, message) {
    if (!condicion) {
        console.error(`❌ ${message}`);
        process.exitCode = 1;
    } else {
        console.log(`✓ ${message}`);
    }
}

/* ── 1. Las 50 cuentas del PDF (págs. 5-7) ─────────────────────────────── */

const PDF_2025 = [
    // [id, nombre, debe, haber]
    [1, 'Activos intangibles (software y licencias)', 410000, 0],
    [2, 'Amortización acumulada de intangibles', 0, 194000],
    [3, 'Arrendamientos', 156000, 0],
    [4, 'Bonos por pagar', 0, 800000],
    [5, 'Caja y bancos', 337750, 0],
    [6, 'Capital común', 0, 1000000],
    [7, 'Capital pagado en exceso del valor nominal', 0, 400000],
    [8, 'Costo de materiales', 3910000, 0],
    [9, 'Costos indirectos de fabricación', 946000, 0],
    [10, 'Cuentas por cobrar comerciales', 1335000, 0],
    [11, 'Cuentas por pagar a proveedores', 0, 780000],
    [12, 'Depreciación acumulada', 0, 2662000],
    [13, 'Devoluciones y descuentos sobre ventas', 229000, 0],
    [14, 'Dividendos decretados', 83000, 0],
    [15, 'Dividendos por pagar', 0, 40000],
    [16, 'Documentos por pagar (préstamo bancario a corto plazo)', 0, 520000],
    [17, 'Edificios', 1800000, 0],
    [18, 'Equipo de transporte', 600000, 0],
    [19, 'Estimación para cuentas incobrables', 0, 40000],
    [20, 'Fletes y distribución', 248000, 0],
    [21, 'Gasto por amortización de intangibles', 44000, 0],
    [22, 'Gasto por depreciación', 382000, 0],
    [23, 'Gastos acumulados por pagar', 0, 214000],
    [24, 'Gastos pagados por anticipado', 72000, 0],
    [25, 'Gastos por intereses', 214000, 0],
    [26, 'Honorarios profesionales', 61000, 0],
    [27, 'Impuesto sobre la renta del periodo', 69500, 0],
    [28, 'Impuesto sobre la renta por pagar', 0, 88000],
    [29, 'Ingresos financieros', 0, 12000],
    [30, 'Inventario de materia prima', 540000, 0],
    [31, 'Inventario de productos en proceso', 165000, 0],
    [32, 'Inventario de productos terminados', 735000, 0],
    [33, 'Inversiones a largo plazo', 250000, 0],
    [34, 'Mano de obra directa', 1415000, 0],
    [35, 'Mantenimiento', 104000, 0],
    [36, 'Maquinaria y equipo', 3480000, 0],
    [37, 'Mobiliario y equipo de oficina', 255000, 0],
    [38, 'Otros gastos generales', 57000, 0],
    [39, 'Pérdidas extraordinarias', 38000, 0],
    [40, 'Porción corriente de la deuda a largo plazo', 0, 250000],
    [41, 'Préstamo bancario a largo plazo', 0, 1600000],
    [42, 'Publicidad y mercadeo', 215000, 0],
    [43, 'Seguros', 70000, 0],
    [44, 'Servicios públicos', 131000, 0],
    [45, 'Sueldos administrativos', 566000, 0],
    [46, 'Sueldos y comisiones de ventas', 488000, 0],
    [47, 'Terrenos', 650000, 0],
    [48, 'Utilidades retenidas', 0, 1976250],
    [49, 'Valores negociables', 60000, 0],
    [50, 'Ventas brutas', 0, 9540000]
];

console.log('\n--- Las 50 cuentas del parcial (págs. 5-7) ---');
assertTrue(accounts.length === 50, 'El aplicativo carga las 50 cuentas del parcial');
let sumaDebe = 0;
let sumaHaber = 0;
PDF_2025.forEach(([id, nombre, debe, haber]) => {
    const acc = accounts.find(a => a.id === id);
    if (!acc) {
        console.error(`❌ Falta la cuenta ${id} (${nombre})`);
        process.exitCode = 1;
        return;
    }
    if (Math.abs(acc.debe_2025 - debe) > 0.005 || Math.abs(acc.haber_2025 - haber) > 0.005) {
        console.error(`❌ Cuenta ${id} ${nombre}: el PDF dice ${debe}/${haber} y el aplicativo ${acc.debe_2025}/${acc.haber_2025}`);
        process.exitCode = 1;
    }
    sumaDebe += acc.debe_2025;
    sumaHaber += acc.haber_2025;
});
assertExact(sumaDebe, 20116250, 'Suma del Debe 2025 = total del PDF');
assertExact(sumaHaber, 20116250, 'Suma del Haber 2025 = total del PDF');
assertExact(Math.abs(sumaDebe - sumaHaber), 0, 'La balanza de comprobación cuadra');

/* ── 2. Los estados de 2024 deben reproducirse exactamente (págs. 2-4) ─── */

console.log('\n--- Estado de resultados 2024 (pág. 2) ---');
const inc24 = context.calcIncomeStatement(accounts, params, 2024);
assertExact(inc24.ventasBrutas, 8750000, 'Ventas brutas 2024');
assertExact(inc24.devoluciones, 175000, 'Devoluciones 2024');
assertExact(inc24.ventasNetas, 8575000, 'Ventas netas 2024');
assertExact(inc24.costoVentas, 5573000, 'Costo de ventas 2024');
assertExact(inc24.utilidadBruta, 3002000, 'Utilidad bruta 2024');
assertExact(inc24.gastosOperativos, 2219000, 'Total gastos de operación 2024');
assertExact(inc24.uaii, 783000, 'UAII 2024');
assertExact(inc24.ingresosFinancieros, 18000, 'Ingresos financieros 2024');
assertExact(inc24.intereses, 165000, 'Gastos por intereses 2024');
assertExact(inc24.perdidasExtra, 25000, 'Pérdidas extraordinarias 2024');
assertExact(inc24.uai, 611000, 'Utilidad antes de impuestos 2024');
assertExact(inc24.isr, 152750, 'ISR 2024');
assertExact(inc24.utilidadNeta, 458250, 'Utilidad neta 2024');
assertExact(inc24.upa, 2.29125, 'Utilidad por acción 2024 (US$2.29)', 0.005);
assertExact(context.getAccountValue(accounts, 14, 2024), 183000, 'Dividendos declarados 2024');

console.log('\n--- Balance general 2024 y comparativo 2023 (pág. 3) ---');
const bal24 = context.calcBalance(accounts, params, 2024);
assertExact(bal24.activoCirculante, 2805250, 'Total activos circulantes 2024');
assertExact(bal24.activoFijoNeto, 3730000, 'Activos fijos netos 2024');
assertExact(bal24.totalActivos, 6985250, 'Total activos 2024');
assertExact(bal24.pasivoCirculante, 1559000, 'Total pasivos circulantes 2024');
assertExact(bal24.totalPasivos, 3609000, 'Total pasivos 2024');
assertExact(bal24.capitalContable, 3376250, 'Total capital contable 2024');
assertExact(bal24.totalPasivosCapital, 6985250, 'Total pasivos y capital 2024');
assertExact(bal24.diferencia, 0, 'El balance 2024 cuadra');
assertExact(context.getAccountValue(accounts, 5, 2023), 310000, 'Caja y bancos 2023');
assertExact(context.getAccountValue(accounts, 48, 2023), 1701000, 'Utilidades retenidas 2023');

console.log('\n--- Estado de flujo de efectivo 2024 (pág. 4) ---');
const cf = context.calcCashFlow(accounts, params);
assertExact(cf[2024].op.operacion, 734250, 'Flujo neto de operación 2024');
assertExact(cf[2024].inv.inversion, -330000, 'Flujo neto de inversión 2024');
assertExact(cf[2024].fin.financiamiento, -277000, 'Flujo neto de financiamiento 2024');
assertExact(cf[2024].variacion, 127250, 'Aumento neto en caja y bancos 2024');
assertExact(cf[2024].cajaInicio, 310000, 'Caja al inicio (2023)');
assertExact(cf[2024].cajaFin, 437250, 'Caja al final 2024');
assertExact(cf[2024].flujoLibre, 227250, 'Flujo de efectivo libre 2024');

/* ── 3. Lo que el aplicativo calcula para 2025 ────────────────────────── */

console.log('\n--- Estado de resultados 2025 (módulo 2) ---');
const inc25 = context.calcIncomeStatement(accounts, params, 2025);
assertExact(inc25.ventasBrutas, 9540000, 'Ventas brutas 2025');
assertExact(inc25.ventasNetas, 9311000, 'Ventas netas 2025');
assertExact(inc25.costoVentas, 6271000, 'Costo de ventas 2025');
assertExact(inc25.utilidadBruta, 3040000, 'Utilidad bruta 2025');
assertExact(inc25.gastosOperativos, 2522000, 'Total gastos de operación 2025');
assertExact(inc25.uaii, 518000, 'UAII 2025');
assertExact(inc25.uai, 278000, 'Utilidad antes de impuestos 2025');
assertExact(inc25.isr, 69500, 'ISR 2025 — el mismo importe de la cuenta 27 del PDF');
assertExact(inc25.utilidadNeta, 208500, 'Utilidad neta 2025');
assertExact(inc25.upa, 1.0425, 'Utilidad por acción 2025', 0.005);

console.log('\n--- Balance general 2025 (módulo 3) ---');
const bal25 = context.calcBalance(accounts, params, 2025);
assertExact(bal25.totalActivos, 7793750, 'Total activos 2025');
assertExact(bal25.totalPasivosCapital, 7793750, 'Total pasivos y capital 2025');
assertExact(bal25.diferencia, 0, 'El balance 2025 cuadra');
assertExact(bal25.retenidasInicio, 1976250, 'Retenidas al inicio (saldo 2024)');
assertExact(bal25.dividendosDeclarados, 83000, 'Dividendos declarados 2025');
assertExact(bal25.retenidasCierre, 2101750, 'Retenidas al cierre (1,976,250 + 208,500 − 83,000)');

console.log('\n--- Estado de flujo de efectivo 2025 (módulo 4) ---');
assertExact(cf[2025].op.operacion, 194500, 'Flujo neto de operación 2025');
assertExact(cf[2025].inv.inversion, -775000, 'Flujo neto de inversión 2025');
assertExact(cf[2025].fin.financiamiento, 481000, 'Flujo neto de financiamiento 2025');
assertExact(cf[2025].variacion, -99500, 'Variación neta de caja 2025');
assertExact(cf[2025].cajaInicio, 437250, 'Caja al inicio 2025');
assertExact(cf[2025].cajaFin, 337750, 'Caja al final 2025 — la cuenta 5 del PDF');
assertExact(cf[2025].conciliacionCaja.diferencia, 0, 'La conciliación de caja 2025 cuadra');
assertExact(cf[2025].flujoLibre, -669500, 'Flujo de efectivo libre 2025');

/* ── 4. Las 13 razones, con las fórmulas del capítulo 3 (pág. 7) ───────── */

console.log('\n--- Las 13 razones financieras (módulo 5) ---');
const ratios = context.calcRatios(accounts, params);

function razonesEsperadas(year) {
    const inc = year === 2024 ? inc24 : inc25;
    const bal = year === 2024 ? bal24 : bal25;
    const arrendamientos = context.getAccountValue(accounts, 3, year);
    const cxcNetas = bal.cxcBrutas - bal.estimacionCxc;
    const ventasDiarias = inc.ventasNetas / 360;
    const cargosFijos = inc.intereses + arrendamientos;
    return {
        margenUtilidad: inc.utilidadNeta / inc.ventasNetas,
        roa: inc.utilidadNeta / bal.totalActivos,
        roe: inc.utilidadNeta / bal.capitalContable,
        rotacionCxc: inc.ventasNetas / cxcNetas,
        ppc: cxcNetas / ventasDiarias,
        rotacionInventario: inc.ventasNetas / bal.inventarioTotal,
        rotacionActivosFijos: inc.ventasNetas / bal.activoFijoNeto,
        rotacionActivosTotales: inc.ventasNetas / bal.totalActivos,
        razonCirculante: bal.activoCirculante / bal.pasivoCirculante,
        razonRapida: (bal.activoCirculante - bal.inventarioTotal) / bal.pasivoCirculante,
        deudasActivos: bal.totalPasivos / bal.totalActivos,
        rotacionInteresGanado: inc.uaii / inc.intereses,
        coberturaCargosFijos: (inc.uaii + arrendamientos) / cargosFijos
    };
}

[2024, 2025].forEach(year => {
    const esperado = razonesEsperadas(year);
    Object.keys(esperado).forEach(key => {
        assertExact(ratios[year][key].value, esperado[key], `${key} ${year}`, 0.005);
    });
});

// Los promedios de la industria del PDF (pág. 7) están cargados como referencia.
const ref = params.referencias;
assertExact(ref.margen_utilidad, 0.045, 'Referencia: margen de utilidad 4.5 %', 0.0001);
assertExact(ref.roa, 0.055, 'Referencia: ROA 5.5 %', 0.0001);
assertExact(ref.roe, 0.115, 'Referencia: ROE 11.5 %', 0.0001);
assertExact(ref.rotacion_cxc, 8.00, 'Referencia: rotación de CxC 8.0', 0.001);
assertExact(ref.ppc, 45, 'Referencia: periodo promedio de cobranza 45 días', 0.001);
assertExact(ref.rotacion_inventario, 7.00, 'Referencia: rotación de inventarios 7.0', 0.001);
assertExact(ref.rotacion_activos_fijos, 2.40, 'Referencia: rotación de activos fijos 2.4', 0.001);
assertExact(ref.rotacion_activos_totales, 1.25, 'Referencia: rotación de activos totales 1.25', 0.001);
assertExact(ref.razon_circulante, 1.90, 'Referencia: razón circulante 1.9', 0.001);
assertExact(ref.razon_rapida, 1.10, 'Referencia: razón rápida 1.1', 0.001);
assertExact(ref.deudas_a_activos, 0.50, 'Referencia: deudas a activos 50 %', 0.001);
assertExact(ref.rotacion_interes_ganado, 4.50, 'Referencia: rotación del interés ganado 4.5', 0.001);
assertExact(ref.cobertura_cargos_fijos, 3.00, 'Referencia: cobertura de cargos fijos 3.0', 0.001);

console.log('\n--- Sistema Du Pont (módulo 5) ---');
const dupont = context.calcDuPont(accounts, params);
assertExact(dupont[2025].roe, inc25.utilidadNeta / bal25.capitalContable, 'ROE por Du Pont 2025 = ROE contable', 0.0005);
assertExact(
    dupont.aportes.margen + dupont.aportes.rotacion + dupont.aportes.apalancamiento,
    dupont[2025].roe - dupont[2024].roe,
    'Los tres aportes de Du Pont suman la variación del ROE',
    0.0005
);

/* ── 5. Los datos complementarios (pág. 6) ────────────────────────────── */

console.log('\n--- Datos complementarios 2025 (pág. 6) ---');
assertExact(params.acciones, 200000, 'Acciones en circulación');
assertExact(params.valor_nominal, 5.00, 'Valor nominal', 0.001);
assertExact(params.isr, 0.25, 'Tasa de ISR', 0.0001);
assertExact(params.dias_comerciales, 360, 'Año comercial');
assertExact(params.productos.garrafones.unidades, 1160000, 'Garrafones vendidos');
assertExact(params.productos.garrafones.precio, 4.50, 'Precio del garrafón', 0.001);
assertExact(params.productos.cubetas.unidades, 480000, 'Cubetas vendidas');
assertExact(params.productos.cubetas.precio, 9.00, 'Precio de la cubeta', 0.001);
assertExact(context.getAccountValue(accounts, 3, 2025), 156000, 'Arrendamientos 2025 (cargo fijo)');
assertExact(context.getAccountValue(accounts, 3, 2024), 144000, 'Arrendamientos 2024 (cargo fijo)');

/* ── 6. Los indicadores complementarios (módulo 7) ────────────────────── */

console.log('\n--- Indicadores complementarios (módulo 7) ---');
const ind = context.calcIndicators(accounts, params);
assertExact(ind.escudo.total, 106500, 'a) Escudo fiscal: (382,000 + 44,000) × 25 %');
// Sin depreciación ni amortización la utilidad antes de impuestos sube
// 426,000 y el ISR sube 106,500 (exactamente el escudo fiscal): la utilidad
// neta sería (278,000 + 426,000) × 0.75 = 528,000.
assertExact(ind.escudo.escenario.sinGastos.uai, 704000, 'a) Utilidad antes de impuestos sin depreciación ni amortización');
assertExact(ind.escudo.escenario.sinGastos.isr, 176000, 'a) ISR sin depreciación ni amortización');
assertExact(ind.escudo.escenario.sinGastos.utilidadNeta, 528000, 'a) Utilidad neta sin depreciación ni amortización');
assertExact(ind.escudo.escenario.sinGastos.flujo, 88000, 'a) Flujo de operación sin depreciación ni amortización');
assertExact(ind.escudo.escenario.sinGastos.utilidadNeta - ind.escudo.escenario.conGastos.utilidadNeta + ind.escudo.total,
    426000, 'a) El escudo fiscal explica la diferencia de utilidad neta');
assertExact(ind.costoAfterIsr.intereses, 160500, 'b) Intereses después del ISR');
assertExact(ind.costoAfterIsr.arrendamientos, 117000, 'b) Arrendamientos después del ISR');
assertExact(ind.valoresAccion[2024].valorLibro, 16.88125, 'c) Valor en libros por acción 2024', 0.005);
assertExact(ind.valoresAccion[2025].valorLibro, 17.50875, 'c) Valor en libros por acción 2025', 0.005);
assertExact(ind.valoresAccion[2024].upa, 2.29125, 'c) Utilidad por acción 2024', 0.005);
assertExact(ind.valoresAccion[2025].upa, 1.0425, 'c) Utilidad por acción 2025', 0.005);
assertExact(ind.ventasProducto.total, 9540000, 'd) Ventas por producto = ventas brutas');
assertExact(ind.ventasProducto.diff, 0, 'd) La conciliación de ventas por producto cuadra');
assertExact(ind.utilidadVsFlujo[2024].diferencia, 276000, 'e) Flujo de operación − utilidad neta 2024');
assertExact(ind.utilidadVsFlujo[2025].diferencia, -14000, 'e) Flujo de operación − utilidad neta 2025');
// g) (PPC real − 45 días) × ventas diarias
const ventasDiarias2025 = inc25.ventasNetas / 360;
const ppcReal = ratios[2025].ppc.value;
assertExact(ind.costoCredito.capitalInmovilizado, (ppcReal - 45) * ventasDiarias2025,
    'g) Costo de la política de crédito: (PPC real − 45) × ventas diarias', 1);
assertExact(ind.costoCredito.capitalInmovilizado, 131125, 'g) Capital inmovilizado en cuentas por cobrar');

/* ── 7. El balance de 2025 se cierra contra el flujo de caja ──────────── */

console.log('\n--- Controles de cuadre del aplicativo (módulo 1) ---');
const validacion = context.validate(accounts, params);
assertExact(validacion.balanceDiff, 0, 'El validador no reporta descuadre en el balance 2025');
assertExact(validacion.caja2025.diferencia, 0, 'El validador no reporta descuadre en la caja 2025');
assertTrue(validacion.alerts.every(a => a.type !== 'danger'),
    'No hay alertas de descuadre con los datos del parcial');

console.log('\nPruebas del parcial completadas.');
