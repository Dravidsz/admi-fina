const fs = require('fs');
const vm = require('vm');
const path = require('path');

// Simular localStorage
const storage = {};
const localStorageMock = {
    getItem: (key) => storage[key] || null,
    setItem: (key, value) => { storage[key] = value; },
    removeItem: (key) => { delete storage[key]; }
};

// Simular document/window para que los scripts no fallen al cargar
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

function assertApprox(actual, expected, message, tolerance = 0.5) {
    const diff = Math.abs(actual - expected);
    if (diff > tolerance) {
        console.error(`❌ ${message}: esperado ${expected}, obtenido ${actual}, dif ${diff}`);
        process.exitCode = 1;
    } else {
        console.log(`✓ ${message}: ${actual} (esperado ${expected})`);
    }
}

function assertExact(actual, expected, message) {
    if (Math.abs(actual - expected) > 0.005) {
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

console.log('\n--- Estado de resultados 2024 ---');
const inc24 = context.calcIncomeStatement(accounts, params, 2024);
assertExact(inc24.ventasNetas, 8575000, 'Ventas netas 2024');
assertExact(inc24.costoVentas, 5573000, 'Costo de ventas 2024');
assertExact(inc24.utilidadBruta, 3002000, 'Utilidad bruta 2024');
assertExact(inc24.uaii, 783000, 'UAII 2024');
assertExact(inc24.uai, 611000, 'UAI 2024');
assertExact(inc24.isr, 152750, 'ISR 2024');
assertExact(inc24.utilidadNeta, 458250, 'Utilidad neta 2024');

console.log('\n--- Estado de resultados 2025 ---');
const inc25 = context.calcIncomeStatement(accounts, params, 2025);
assertExact(inc25.ventasNetas, 9311000, 'Ventas netas 2025');
assertExact(inc25.costoVentas, 6271000, 'Costo de ventas 2025');
assertExact(inc25.utilidadBruta, 3040000, 'Utilidad bruta 2025');
assertExact(inc25.uaii, 518000, 'UAII 2025');
assertExact(inc25.uai, 278000, 'UAI 2025');
assertExact(inc25.isr, 69500, 'ISR 2025');
assertExact(inc25.utilidadNeta, 208500, 'Utilidad neta 2025');

console.log('\n--- Balance 2025 ---');
const bal25 = context.calcBalance(accounts, params, 2025);
assertExact(bal25.totalActivos, 7793750, 'Total activos 2025');
assertExact(bal25.totalPasivosCapital, 7793750, 'Total pasivos + capital 2025');
assertExact(bal25.diferencia, 0, 'Balance cuadrado');
assertExact(bal25.retenidasCierre, 2101750, 'Retenidas cierre 2025');

console.log('\n--- Flujo de efectivo ---');
const cf = context.calcCashFlow(accounts, params);
assertExact(cf[2024].op.operacion, 734250, 'Flujo operación 2024');
assertExact(cf[2024].flujoLibre, 227250, 'Flujo libre 2024');
assertExact(cf[2025].op.operacion, 194500, 'Flujo operación 2025');
assertExact(cf[2025].inv.inversion, -775000, 'Flujo inversión 2025');
assertExact(cf[2025].fin.financiamiento, 481000, 'Flujo financiamiento 2025');
assertExact(cf[2025].flujoLibre, -669500, 'Flujo libre 2025');
assertExact(cf[2025].cajaFin, 337750, 'Caja final 2025');

console.log('\n--- Razones financieras ---');
const ratios = context.calcRatios(accounts, params);
assertApprox(ratios[2024].margenUtilidad.value * 100, 5.34, 'Margen 2024 %', 0.01);
assertApprox(ratios[2025].margenUtilidad.value * 100, 2.24, 'Margen 2025 %', 0.01);
assertApprox(ratios[2024].roa.value * 100, 6.56, 'ROA 2024 %', 0.01);
assertApprox(ratios[2025].roa.value * 100, 2.68, 'ROA 2025 %', 0.01);
assertApprox(ratios[2024].roe.value * 100, 13.57, 'ROE 2024 %', 0.01);
assertApprox(ratios[2025].roe.value * 100, 5.95, 'ROE 2025 %', 0.01);
assertApprox(ratios[2025].ppc.value, 50.07, 'PPC 2025', 0.01);
assertApprox(ratios[2025].rotacionCxc.value, 7.19, 'Rotación CxC 2025', 0.01);

console.log('\n--- Du Pont ---');
const dupont = context.calcDuPont(accounts, params);
assertApprox(dupont.aportes.margen * 100, -7.89, 'Aporte margen Du Pont', 0.01);
assertApprox(dupont.aportes.rotacion * 100, -0.15, 'Aporte rotación Du Pont', 0.01);
assertApprox(dupont.aportes.apalancamiento * 100, 0.42, 'Aporte apalancamiento Du Pont', 0.01);
assertApprox(dupont.aportes.total * 100, -7.62, 'Variación total ROE', 0.01);

console.log('\n--- Indicadores complementarios ---');
const indicators = context.calcIndicators(accounts, params);
assertExact(indicators.escudo.total, 106500, 'Escudo fiscal total');
assertExact(indicators.ventasProducto.total, 9540000, 'Ventas por producto');
assertExact(indicators.ventasProducto.diff, 0, 'Diferencia ventas producto');
assertApprox(indicators.costoCredito.ppcReal, 50.07, 'PPC real 2025', 0.01);
assertApprox(indicators.costoCredito.capitalInmovilizado, 131125, 'Capital inmovilizado', 0.5);

console.log('\n--- Validación ---');
const validation = context.validate(accounts, params);
const success = validation.alerts.some(a => a.type === 'success');
if (success) {
    console.log('✓ Validación exitosa');
} else {
    console.error('❌ Validación fallida:', validation.alerts);
    process.exitCode = 1;
}

console.log('\n--- Simulaciones del caso ---');

// Simulación de descuadre visible
const descData = JSON.parse(JSON.stringify(data));
descData.accounts.find(a => a.id === 10).debe_2025 += 100000;
const descVal = context.validate(descData.accounts, descData.params);
const descBalanza = descVal.alerts.some(a => a.type === 'danger' && a.message.includes('Balanza') && a.message.includes('100,000'));
const descBalance = descVal.alerts.some(a => a.type === 'danger' && a.message.includes('Balance') && a.message.includes('100,000'));
if (descBalanza && descBalance) {
    console.log('✓ Descuadre visible detectado');
} else {
    console.error('❌ Descuadre visible no detectado correctamente');
    process.exitCode = 1;
}

// Simulación de cobro
const cobroData = JSON.parse(JSON.stringify(data));
cobroData.accounts.find(a => a.id === 10).debe_2025 += 100000;
cobroData.accounts.find(a => a.id === 5).debe_2025 -= 100000;
const cobroRatios = context.calcRatios(cobroData.accounts, cobroData.params);
const cobroCf = context.calcCashFlow(cobroData.accounts, cobroData.params);
assertApprox(cobroRatios[2025].rotacionCxc.value, 6.67, 'Rotación CxC simulación cobro', 0.01);
assertApprox(cobroRatios[2025].ppc.value, 53.94, 'PPC simulación cobro', 0.01);
assertExact(cobroCf[2025].op.operacion, 94500, 'Flujo operación simulación cobro');
assertExact(cobroCf[2025].cajaFin, 237750, 'Caja final simulación cobro');

// Simulación de intereses
const intData = JSON.parse(JSON.stringify(data));
intData.accounts.find(a => a.id === 25).debe_2025 += 10000;
intData.accounts.find(a => a.id === 5).debe_2025 -= 7500;
intData.accounts.find(a => a.id === 28).haber_2025 -= 2500;
const intInc = context.calcIncomeStatement(intData.accounts, intData.params, 2025);
const intBal = context.calcBalance(intData.accounts, intData.params, 2025);
const intRatios = context.calcRatios(intData.accounts, intData.params);
assertExact(intInc.uaii, 518000, 'UAII simulación intereses');
assertExact(intInc.isr, 67000, 'ISR simulación intereses');
assertExact(intInc.utilidadNeta, 201000, 'Utilidad neta simulación intereses');
assertExact(intBal.caja, 330250, 'Caja simulación intereses');
assertApprox(intRatios[2025].rotacionInteresGanado.value, 2.31, 'Cobertura intereses simulación', 0.01);
assertApprox(intRatios[2025].coberturaCargosFijos.value, 1.77, 'Cobertura cargos fijos simulación', 0.01);


console.log('\n--- Formato monetario de Panamá ---');
assertTrue(context.fmtMoney(1000) === '1,000.00', 'fmtMoney(1,000) -> "1,000.00"');
assertTrue(context.fmtMoney(10500.75) === '10,500.75', 'fmtMoney(10,500.75)');
assertTrue(context.fmtMoney(125000) === '125,000.00', 'fmtMoney(125,000)');
assertTrue(context.fmtMoney(1500000.99) === '1,500,000.99', 'fmtMoney(1,500,000.99)');
assertTrue(context.fmtMoney(0) === '0.00', 'fmtMoney(0) -> "0.00"');
assertTrue(context.fmtMoney(-175000) === '-175,000.00', 'fmtMoney negativo');
assertTrue(context.fmtMoney(null) === '—', 'fmtMoney(null) -> "—"');
assertTrue(context.fmtMoney(Infinity) === 'N/D', 'fmtMoney(Infinity) -> "N/D"');
assertTrue(context.fmtNumero(1160000) === '1,160,000', 'fmtNumero unidades');

console.log('\n--- El formato visual no altera el dato almacenado ---');
const datoPersistido = 1500000.99;
assertTrue(typeof datoPersistido === 'number' && datoPersistido === 1500000.99, 'El valor persistido sigue siendo el numero sin separadores');
assertTrue(context.parseNumero(context.fmtMoney(datoPersistido)).valor === datoPersistido, 'Ciclo ida y vuelta fmtMoney -> parseNumero sin perdida');

console.log('\n--- Divisor en cero: N/D con motivo, nunca Infinity ---');
const ceroData = JSON.parse(JSON.stringify(data));
ceroData.accounts.find(a => a.id === 25).debe_2025 = 0;
const ceroRatios = context.calcRatios(ceroData.accounts, ceroData.params);
assertTrue(ceroRatios[2025].rotacionInteresGanado.value === null, 'Rotacion del interes sin dato cuando intereses = 0');
assertTrue(ceroRatios[2025].rotacionInteresGanado.motivo === 'gastos por intereses en cero', 'Motivo del divisor en cero');
const ceroStatus = context.getStatus(ceroRatios[2025].rotacionInteresGanado.value, 4.5, 'mayor', ceroRatios[2025].rotacionInteresGanado.motivo);
assertTrue(ceroStatus.key === 'nodata', 'El semaforo no marca Favorable un valor no calculable');
assertTrue(ceroStatus.text.includes('gastos por intereses en cero'), 'El semaforo informa el motivo');

const ceroAcciones = JSON.parse(JSON.stringify(data));
ceroAcciones.params.acciones = 0;
const ceroInd = context.calcIndicators(ceroAcciones.accounts, ceroAcciones.params);
assertTrue(ceroInd.valoresAccion[2025].upa === null, 'UPA nula con acciones = 0');
assertTrue(ceroInd.valoresAccion[2025].upaMotivo === 'acciones comunes en cero', 'Motivo de acciones en cero');

const ceroDias = JSON.parse(JSON.stringify(data));
ceroDias.params.dias_comerciales = 0;
const ceroDiasRatios = context.calcRatios(ceroDias.accounts, ceroDias.params);
assertTrue(ceroDiasRatios[2025].ppc.value === null, 'PPC sin dato con dias comerciales = 0');

console.log('\n--- Conciliacion de caja: control real, no tautologico ---');
const cajaData = JSON.parse(JSON.stringify(data));
cajaData.accounts.find(a => a.id === 5).debe_2025 += 5000;
const cajaVal = context.validate(cajaData.accounts, cajaData.params);
const cajaAlerta = cajaVal.alerts.some(a => a.type === 'danger' && a.message.includes('Caja 2025 descuadrada'));
assertTrue(cajaAlerta, 'La conciliacion de caja detecta el descuadre');
assertApprox(cajaVal.caja2025.diferencia, 5000, 'Diferencia de caja detectada', 0.5);

console.log('\n--- Arrendamiento: se toma del anio evaluado ---');
const arrData = JSON.parse(JSON.stringify(data));
arrData.accounts.find(a => a.id === 50).haber_2025 = arrData.accounts.find(a => a.id === 50).saldo_2024;
const arrRatios = context.calcRatios(arrData.accounts, arrData.params);
const arrInc = context.calcIncomeStatement(arrData.accounts, arrData.params, 2025);
const esperadoCobertura = (arrInc.uaii + 156000) / (214000 + 156000);   // arrendamiento de 2025
const coberturaCon2024 = (arrInc.uaii + 144000) / (214000 + 144000);   // arrendamiento de 2024
assertApprox(arrRatios[2025].coberturaCargosFijos.value, esperadoCobertura, 'Cobertura usa el arrendamiento de 2025', 0.01);
assertTrue(Math.abs(arrRatios[2025].coberturaCargosFijos.value - coberturaCon2024) > 0.001, 'La cobertura NO usa el arrendamiento del anio anterior');

console.log('\n--- Captura con ceros ---');
const ceroCaptura = JSON.parse(JSON.stringify(data));
ceroCaptura.accounts.find(a => a.id === 5).debe_2025 = 0;
ceroCaptura.accounts.find(a => a.id === 5).haber_2025 = 0;
const ceroCapturaVal = context.validate(ceroCaptura.accounts, ceroCaptura.params);
assertTrue(ceroCapturaVal.balanzaDiff > 0, 'Un debe de 0 no se confunde con un campo vacio');

console.log('\n--- ISR redondeado al centavo ---');
const isrData = JSON.parse(JSON.stringify(data));
isrData.params.isr = 0.3333;
const isrInc = context.calcIncomeStatement(isrData.accounts, isrData.params, 2025);
assertTrue(Math.abs(isrInc.isr - Math.round(isrInc.isr * 100) / 100) < 1e-9, 'El ISR se registra al centavo');

/* =========================================================================
   Base 2023: el motor debe poder derivar el balance de 2023
   ========================================================================= */

console.log('\n--- Balance 2023 (controles de carga del parcial) ---');
const bal23 = context.calcBalance(accounts, params, 2023);
assertExact(bal23.activoCirculante, 2541000, 'Activo circulante 2023');
assertExact(bal23.activoFijoNeto, 3730000, 'Activos fijos netos 2023');
assertExact(bal23.otrosActivosNetos, 460000, 'Otros activos netos 2023');
assertExact(bal23.totalActivos, 6731000, 'Total de activos 2023');
assertExact(bal23.totalPasivos, 3630000, 'Total de pasivos 2023');
assertExact(bal23.capitalContable, 3101000, 'Capital contable 2023');
assertExact(bal23.totalPasivosCapital, 6731000, 'Total pasivos + capital 2023');
assertExact(bal23.diferencia, 0, 'El balance 2023 queda cuadrado');
assertExact(bal23.retenidasCierre, 1701000, 'Utilidades retenidas al cierre de 2023');
assertTrue(bal23.retenidasInicio === null, 'El saldo de apertura de 2023 se declara desconocido');

console.log('\n--- Estado de resultados 2023: sin datos de resultados ---');
const inc23 = context.calcIncomeStatement(accounts, params, 2023);
assertExact(inc23.ventasNetas, 0, 'Ventas netas 2023');
assertExact(inc23.uaii, 0, 'UAII 2023');
assertExact(inc23.utilidadNeta, 0, 'Utilidad neta 2023');
assertTrue(inc23.ventasNetas !== context.calcIncomeStatement(accounts, params, 2025).ventasNetas,
    'El estado de 2023 no arrastra las cifras de 2025');

console.log('\n--- validate(): controles de balance por año ---');
const vBase = context.validate(accounts, params);
assertExact(vBase.balanceDiff, 0, 'Balance 2025 cuadrado');
assertExact(vBase.balanceDiff2024, 0, 'Balance 2024 cuadrado');
assertExact(vBase.balanceDiff2023, 0, 'Balance 2023 cuadrado');
assertExact(vBase.base2023.totalActivos, 6731000, 'Base 2023: total de activos');
assertTrue(vBase.base2023.diferencias.length === 0, 'La base 2023 coincide con los controles de carga');
assertTrue(vBase.alerts.some(a => a.type === 'success'), 'El caso base no produce alertas');

const desbalance24 = JSON.parse(JSON.stringify(data));
desbalance24.accounts.find(a => a.id === 36).saldo_2024 += 50000;
const v24 = context.validate(desbalance24.accounts, desbalance24.params);
assertExact(v24.balanceDiff2024, 50000, 'Se detecta el descuadre del balance 2024');
assertTrue(v24.alerts.some(a => a.type === 'danger' && a.message.includes('Balance 2024 descuadrado')),
    'La alerta del balance 2024 se presenta');

const desbalance23 = JSON.parse(JSON.stringify(data));
desbalance23.accounts.find(a => a.id === 47).saldo_2023 += 25000;
const v23 = context.validate(desbalance23.accounts, desbalance23.params);
assertExact(v23.balanceDiff2023, 25000, 'Se detecta el descuadre del balance 2023');
assertTrue(v23.alerts.some(a => a.type === 'danger' && a.message.includes('Balance 2023 descuadrado')),
    'La alerta del balance 2023 se presenta');

const baseDistinta = JSON.parse(JSON.stringify(data));
baseDistinta.accounts.find(a => a.id === 30).saldo_2023 += 1000;
const vb = context.validate(baseDistinta.accounts, baseDistinta.params);
assertTrue(vb.alerts.some(a => a.type === 'warning' && a.message.includes('controles de carga')),
    'La base 2023 alterada avisa contra los controles de carga');

/* =========================================================================
   Cadenas de contrapartida: cada una debe dejar el caso cuadrado
   ========================================================================= */

console.log('\n--- Cadenas de contrapartida verificadas ---');

/**
 * Aplica una cadena de movimientos y comprueba que TODOS los controles
 * quedan en cero: balanza, balance, ISR y caja.
 *
 * `ignorar` admite los avisos legítimos: la conciliación de ventas por
 * producto, por ejemplo, debe avisar cuando cambia la venta bruta sin
 * cambiar el mix de unidades y precios.
 */
function cadenaCuadra(nombre, movimientos, ignorar) {
    const d = JSON.parse(JSON.stringify(data));
    movimientos.forEach(([id, lado, delta]) => {
        const acc = d.accounts.find(a => a.id === id);
        if (lado === 'debe') acc.debe_2025 = (acc.debe_2025 || 0) + delta;
        else acc.haber_2025 = (acc.haber_2025 || 0) + delta;
    });
    const v = context.validate(d.accounts, d.params);
    const permitidos = (ignorar || []).map(frag => v.alerts.filter(a => a.message.includes(frag)));
    const fallos = v.alerts.filter(a => a.type !== 'success' && !(ignorar || []).some(frag => a.message.includes(frag)));
    if (fallos.length > 0) {
        console.error(`❌ ${nombre}:`);
        fallos.forEach(a => console.error(`      ${a.message}`));
        process.exitCode = 1;
    } else {
        const extra = permitidos.flat().length > 0 ? ' (con el aviso esperado)' : '';
        console.log(`✓ ${nombre}${extra}`);
    }
    return { datos: d, validacion: v };
}

const T = params.isr;

// Reclasificación entre cuentas de balance
cadenaCuadra('CxC +100,000 ⇄ Caja −100,000', [[10, 'debe', 100000], [5, 'debe', -100000]]);
cadenaCuadra('CxC +100,000 ⇄ Proveedores +100,000', [[10, 'debe', 100000], [11, 'haber', 100000]]);
cadenaCuadra('Inventario MP +100,000 ⇄ Proveedores +100,000', [[30, 'debe', 100000], [11, 'haber', 100000]]);
cadenaCuadra('Maquinaria +100,000 ⇄ Préstamo LP +100,000', [[36, 'debe', 100000], [41, 'haber', 100000]]);
cadenaCuadra('Maquinaria +100,000 ⇄ Caja −100,000', [[36, 'debe', 100000], [5, 'debe', -100000]]);
cadenaCuadra('Préstamo LP +100,000 ⇄ Porción corriente −100,000', [[41, 'haber', 100000], [40, 'haber', -100000]]);
cadenaCuadra('Dividendos +100,000 ⇄ Caja −100,000', [[14, 'debe', 100000], [5, 'debe', -100000]]);
cadenaCuadra('Dividendos +100,000 ⇄ Dividendos por pagar +100,000', [[14, 'debe', 100000], [15, 'haber', 100000]]);
cadenaCuadra('Valores negociables +100,000 ⇄ Caja −100,000', [[49, 'debe', 100000], [5, 'debe', -100000]]);
cadenaCuadra('Intangibles +100,000 ⇄ Caja −100,000', [[1, 'debe', 100000], [5, 'debe', -100000]]);

// Gasto no monetario: la cuenta acumuladora y la cadena del ISR
cadenaCuadra('Gasto depreciación +100,000 ⇄ Acum. +100,000 ⇄ ISR −25,000',
    [[22, 'debe', 100000], [12, 'haber', 100000], [27, 'debe', -T * 100000], [28, 'haber', -T * 100000]]);
cadenaCuadra('Gasto amortización +100,000 ⇄ Acum. +100,000 ⇄ ISR −25,000',
    [[21, 'debe', 100000], [2, 'haber', 100000], [27, 'debe', -T * 100000], [28, 'haber', -T * 100000]]);

// Gasto monetario pagado en caja
cadenaCuadra('Sueldos +100,000 ⇄ Caja −100,000 ⇄ ISR −25,000',
    [[45, 'debe', 100000], [5, 'debe', -100000], [27, 'debe', -T * 100000], [28, 'haber', -T * 100000]]);
cadenaCuadra('Intereses +100,000 ⇄ Caja −100,000 ⇄ ISR −25,000',
    [[25, 'debe', 100000], [5, 'debe', -100000], [27, 'debe', -T * 100000], [28, 'haber', -T * 100000]]);
cadenaCuadra('Pérdidas extraordinarias +100,000 ⇄ Caja −100,000 ⇄ ISR −25,000',
    [[39, 'debe', 100000], [5, 'debe', -100000], [27, 'debe', -T * 100000], [28, 'haber', -T * 100000]]);

// Ingresos
cadenaCuadra('Ventas +100,000 ⇄ Caja +100,000 ⇄ ISR +25,000',
    [[50, 'haber', 100000], [5, 'debe', 100000], [27, 'debe', T * 100000], [28, 'haber', T * 100000]],
    ['Ventas por producto']);
cadenaCuadra('Ventas +100,000 ⇄ CxC +100,000 ⇄ ISR +25,000',
    [[50, 'haber', 100000], [10, 'debe', 100000], [27, 'debe', T * 100000], [28, 'haber', T * 100000]],
    ['Ventas por producto']);
cadenaCuadra('Ingresos financieros +100,000 ⇄ Caja +100,000 ⇄ ISR +25,000',
    [[29, 'haber', 100000], [5, 'debe', 100000], [27, 'debe', T * 100000], [28, 'haber', T * 100000]]);

// Intereses capitalizados en deuda
cadenaCuadra('Intereses +100,000 ⇄ Documentos por pagar +100,000 ⇄ ISR −25,000',
    [[25, 'debe', 100000], [16, 'haber', 100000], [27, 'debe', -T * 100000], [28, 'haber', -T * 100000]]);

console.log('\n--- La conciliación por producto avisa cuando cambia el mix ---');
{
    const r = cadenaCuadra('Ventas +100,000 sin tocar el mix (aviso esperado)',
        [[50, 'haber', 100000], [5, 'debe', 100000], [27, 'debe', T * 100000], [28, 'haber', T * 100000]],
        ['Ventas por producto']);
    assertExact(r.validacion.ventasDiff, 100000, 'La diferencia de ventas por producto se informa');

    // Con el mix actualizado, la conciliación vuelve a cero.
    const conMix = JSON.parse(JSON.stringify(data));
    conMix.accounts.find(a => a.id === 50).haber_2025 += 100000;
    conMix.accounts.find(a => a.id === 5).debe_2025 += 100000;
    conMix.accounts.find(a => a.id === 27).debe_2025 += T * 100000;
    conMix.accounts.find(a => a.id === 28).haber_2025 += T * 100000;
    conMix.params.productos.garrafones.unidades += 100000 / 4.5;
    const vMix = context.validate(conMix.accounts, conMix.params);
    assertTrue(vMix.ventasDiff < 1, 'Con el mix de productos actualizado, la conciliación queda en cero');
}

console.log('\n--- Asistente de descuadre ---');
{
    const v = context.validate(accounts, params);
    const sinEdicion = context.sugerirContrapartidas(accounts, params, v, null);
    assertTrue(Array.isArray(sinEdicion.sugerencias), 'Sin edición el asistente devuelve una lista de sugerencias');
    assertTrue(sinEdicion.sugerencias.length === 0, 'Sin descuadre y sin edición no hay sugerencias');

    // Activo: la contrapartida es el efectivo.
    const asisActivo = context.sugerirContrapartidas(accounts, params, v,
        { id: 10, year: 2025, lado: 'debe', delta: 100000 });
    const pasosActivo = asisActivo.sugerencias[0].pasos;
    assertTrue(pasosActivo.length === 2, 'La cadena del activo tiene dos pasos');
    assertTrue(pasosActivo[0].id === 10 && pasosActivo[0].estado === 'aplicado', 'El primer paso es el cambio ya aplicado');
    assertTrue(pasosActivo[1].id === 5 && pasosActivo[1].delta === -100000, 'La contrapartida del activo es la caja por el importe opuesto');
    assertTrue(asisActivo.sugerencias[0].alternativas.some(a => a.id === 11 && a.delta === 100000),
        'Los proveedores se ofrecen como alternativa');

    // Gasto no monetario: cuenta acumuladora y cadena del ISR.
    const asisGasto = context.sugerirContrapartidas(accounts, params, v,
        { id: 22, year: 2025, lado: 'debe', delta: 100000 });
    const pasosGasto = asisGasto.sugerencias[0].pasos;
    assertTrue(pasosGasto.some(p => p.id === 12 && p.delta === 100000), 'El gasto no monetario se compensa con la depreciación acumulada');
    assertTrue(pasosGasto.some(p => p.id === 27 && Math.abs(p.delta + T * 100000) < 0.005), 'La cadena incluye la cuenta 27');
    assertTrue(pasosGasto.some(p => p.id === 28 && Math.abs(p.delta + T * 100000) < 0.005), 'La cadena incluye la cuenta 28');
    assertTrue(!pasosGasto.some(p => p.id === 5), 'El gasto no monetario no mueve el efectivo');

    // Ingreso: el efectivo y la cadena del ISR con signo positivo.
    const asisIngreso = context.sugerirContrapartidas(accounts, params, v,
        { id: 50, year: 2025, lado: 'haber', delta: 100000 });
    const pasosIngreso = asisIngreso.sugerencias[0].pasos;
    assertTrue(pasosIngreso.some(p => p.id === 5 && p.delta === 100000), 'El ingreso se compensa con la caja');
    assertTrue(pasosIngreso.some(p => p.id === 27 && Math.abs(p.delta - T * 100000) < 0.005), 'El ISR sube con el ingreso');

    // La cuenta 48 es un saldo de apertura: no se edita.
    const asisRetenidas = context.sugerirContrapartidas(accounts, params, v,
        { id: 48, year: 2025, lado: 'haber', delta: 100000 });
    assertTrue(asisRetenidas.sugerencias[0].tipo === 'warning', 'La cuenta 48 produce un aviso, no una cadena');
    assertTrue(asisRetenidas.sugerencias[0].causa.includes('apertura'), 'El aviso explica que es el saldo de apertura');

    // Un cambio de 2024 se avisa con su propagación al año siguiente.
    const asis2024 = context.sugerirContrapartidas(accounts, params, v,
        { id: 50, year: 2024, lado: 'saldo', delta: 100000 });
    assertTrue(asis2024.sugerencias[0].tipo === 'warning', 'Un cambio de 2024 se avisa como advertencia');
    assertTrue(asis2024.sugerencias[0].causa.includes('2025'), 'El aviso recuerda el efecto en el año siguiente');
}

console.log('\n--- Indicadores nuevos: escenario del escudo, participación y ajustes ---');
{
    const ind = context.calcIndicators(accounts, params);
    assertExact(ind.escudo.gastoSinEfectivo, 426000, 'Gasto sin salida de efectivo');
    assertExact(ind.escudo.escenario.conGastos.uai, 278000, 'UAI con los gastos registrados');
    assertExact(ind.escudo.escenario.conGastos.isr, 69500, 'ISR con los gastos registrados');
    assertExact(ind.escudo.escenario.conGastos.utilidadNeta, 208500, 'Utilidad neta con los gastos registrados');
    assertExact(ind.escudo.escenario.conGastos.flujo, 194500, 'Flujo de operación con los gastos registrados');
    assertExact(ind.escudo.escenario.sinGastos.uai, 704000, 'UAI sin depreciación ni amortización');
    assertExact(ind.escudo.escenario.sinGastos.isr, 176000, 'ISR sin depreciación ni amortización');
    assertExact(ind.escudo.escenario.sinGastos.utilidadNeta, 528000, 'Utilidad neta sin depreciación ni amortización');
    assertExact(ind.escudo.escenario.sinGastos.flujo, 88000, 'Flujo de operación sin depreciación ni amortización');
    assertExact(ind.escudo.escenario.conGastos.ajusteCapitalTrabajo, -440000, 'Ajuste neto por capital de trabajo');

    assertApprox(ind.ventasProducto.participacion.garrafones, 54.72, 'Participación de los garrafones', 0.01);
    assertApprox(ind.ventasProducto.participacion.cubetas, 45.28, 'Participación de las cubetas', 0.01);

    const ajustes24 = ind.utilidadVsFlujo[2024].ajustes;
    assertTrue(ajustes24.length === 6, 'Se listan los seis ajustes de capital de trabajo');
    assertExact(ajustes24[0].valor, -85000, 'Mayor ajuste de 2024: inventarios');
    assertExact(ajustes24[1].valor, -77000, 'Segundo ajuste de 2024: cuentas por cobrar');
    assertExact(ajustes24[2].valor, 45000, 'Tercer ajuste de 2024: proveedores');
    const ajustes25 = ind.utilidadVsFlujo[2025].ajustes;
    assertExact(ajustes25[0].valor, -285000, 'Mayor ajuste de 2025: inventarios');
    assertExact(ajustes25[1].valor, -267000, 'Segundo ajuste de 2025: cuentas por cobrar');
    assertExact(ajustes25[2].valor, 125000, 'Tercer ajuste de 2025: proveedores');
}

console.log('\n--- Análisis horizontal y vertical por cuenta ---');
{
    const hv = context.calcHorizontalVertical(accounts, params);
    assertTrue(hv.filas.length === 50, 'El análisis por cuenta cubre las 50 cuentas');
    const fila = id => hv.filas.find(f => f.id === id);

    const ventas = fila(50);
    assertExact(ventas.v24, 8750000, 'Ventas brutas 2024');
    assertExact(ventas.v25, 9540000, 'Ventas brutas 2025');
    assertExact(ventas.delta, 790000, 'Cambio absoluto de las ventas brutas');
    assertApprox(ventas.pctCambio, 9.03, 'Cambio porcentual de las ventas brutas', 0.01);
    assertApprox(ventas.pctVertical24, 102.04, 'Participación vertical de las ventas brutas 2024', 0.01);

    const devoluciones = fila(13);
    assertExact(devoluciones.v24, -175000, 'Devoluciones 2024 en negativo');
    assertExact(devoluciones.v25, -229000, 'Devoluciones 2025 en negativo');
    assertExact(devoluciones.delta, -54000, 'Cambio absoluto de las devoluciones');
    assertApprox(devoluciones.pctCambio, 30.86, 'Las devoluciones crecen 30.86 % en su magnitud', 0.01);
    assertApprox(devoluciones.pctVertical25, -2.46, 'Participación vertical de las devoluciones 2025', 0.01);

    const activos = fila(10);
    assertExact(activos.v24, 1060000, 'Cuentas por cobrar 2024');
    assertApprox(activos.pctVertical25, 17.13, 'Las cuentas por cobrar son el 17.13 % del activo de 2025', 0.01);
    assertTrue(activos.baseVertical === 'Total de activos', 'Las cuentas de balance se miden sobre el total de activos');

    const retenidas = fila(48);
    assertExact(retenidas.v25, 2101750, 'Utilidades retenidas al cierre de 2025');
    assertApprox(retenidas.pctCambio, 6.35, 'Las utilidades retenidas crecen 6.35 %', 0.01);

    const isr = fila(27);
    assertExact(isr.v24, 152750, 'ISR del periodo 2024');
    assertApprox(isr.pctVertical25, 0.75, 'El ISR pesa 0.75 % de las ventas netas de 2025', 0.01);
}

console.log('\n--- Signo del estado de flujo: efecto sobre el efectivo ---');
{
    const cf = context.calcCashFlow(accounts, params);
    assertExact(cf[2025].op.efectoCartera, -267000, 'Variación de cuentas por cobrar en el flujo');
    assertExact(cf[2025].op.efectoInventario, -285000, 'Variación de inventarios en el flujo');
    assertExact(cf[2025].op.efectoProveedores, 125000, 'Variación de proveedores en el flujo');
    assertExact(cf[2025].op.efectoIsrPorPagar, -22000, 'Variación del ISR por pagar en el flujo');
    assertExact(cf[2024].op.efectoCartera, -77000, 'Variación de cuentas por cobrar 2024 en el flujo');
    assertExact(cf[2024].op.efectoGastosAcum, 13000, 'Variación de gastos acumulados 2024 en el flujo');
}

console.log('\nPruebas completadas.');
