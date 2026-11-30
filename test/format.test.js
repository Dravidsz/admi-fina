/* Pruebas de la política de formato numérico (js/format.js). */

const fs = require('fs');
const vm = require('vm');
const path = require('path');

const sandbox = {
    console, JSON, Math, parseFloat, parseInt, isNaN, Array, Object, String, Number, Date, RegExp, Error, Set, Map
};
const context = vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js/format.js'), 'utf8'), context);

let fallos = 0;

function assertTrue(condicion, message) {
    if (!condicion) {
        console.error(`❌ ${message}`);
        fallos++;
        process.exitCode = 1;
    } else {
        console.log(`✓ ${message}`);
    }
}

function assertEqual(actual, expected, message) {
    if (actual !== expected) {
        console.error(`❌ ${message}: esperado "${expected}", obtenido "${actual}"`);
        fallos++;
        process.exitCode = 1;
    } else {
        console.log(`✓ ${message}: "${actual}"`);
    }
}

console.log('\n--- Formato monetario: coma de millares, punto decimal, 2 decimales ---');
assertEqual(context.fmtMoney(1000), '1,000.00', 'Mil');
assertEqual(context.fmtMoney(10500.75), '10,500.75', 'Miles con decimales');
assertEqual(context.fmtMoney(125000), '125,000.00', 'Cientos de miles');
assertEqual(context.fmtMoney(1500000.99), '1,500,000.99', 'Millones con decimales');
assertEqual(context.fmtMoney(20116250), '20,116,250.00', 'Total de la balanza 2025');
assertEqual(context.fmtMoney(0), '0.00', 'Cero');
assertEqual(context.fmtMoney(-175000), '-175,000.00', 'Importe negativo');
assertEqual(context.fmtMoney(2.29125), '2.29', 'Redondeo a dos decimales');
assertEqual(context.fmtMoney(null), '—', 'Sin importe');
assertEqual(context.fmtMoney(undefined), '—', 'Importe indefinido');
assertEqual(context.fmtMoney(Infinity), 'N/D', 'Importe no finito');
assertEqual(context.fmtMoney(NaN), 'N/D', 'NaN');

console.log('\n--- Formato de cantidades y porcentajes ---');
assertEqual(context.fmtNumero(1160000), '1,160,000', 'Unidades');
assertEqual(context.fmtNumero(480000, 2), '480,000.00', 'Unidades con decimales');
assertEqual(context.fmtPct(5.34), '5.34%', 'Porcentaje');
assertEqual(context.fmtPct(-7.89), '-7.89%', 'Porcentaje negativo');
assertEqual(context.fmtRatio(8.3412), '8.34×', 'Razón');
assertEqual(context.fmtDays(50.0712), '50.07 días', 'Días');
assertEqual(context.fmtFactor(1.22764), '1.2276', 'Factor Du Pont');
assertEqual(context.fmtPuntos(-0.0789), '-7.89', 'Puntos porcentuales');
assertEqual(context.fmtPuntos(0.0042), '+0.42', 'Puntos porcentuales positivos');
assertEqual(context.fmtPct(null), 'N/D', 'Porcentaje sin dato');

console.log('\n--- Lectura de importes escritos con separadores ---');
const casos = [
    ['1,000.00', 1000],
    ['10,500.75', 10500.75],
    ['125,000', 125000],
    ['1,500,000.99', 1500000.99],
    ['20,116,250', 20116250],
    ['1335000', 1335000],
    ['1.234,56', 1234.56],
    ['1 234,56', 1234.56],
    ['$1,234.56', 1234.56],
    ['(1,234.56)', -1234.56],
    ['-1,234.56', -1234.56],
    ['+1,234.56', 1234.56],
    ['0.5', 0.5],
    ['4.50', 4.5],
    ['', null]
];
casos.forEach(([texto, esperado]) => {
    const r = context.parseNumero(texto);
    assertTrue(r.valido && r.valor === esperado, `parseNumero("${texto}") → ${esperado}`);
});

console.log('\n--- Lectura de importes inválidos ---');
['abc', '12abc', '1.2.3.4', '--5', '$'].forEach(texto => {
    const r = context.parseNumero(texto);
    assertTrue(!r.valido && r.valido !== true, `parseNumero("${texto}") se rechaza`);
});

console.log('\n--- Ida y vuelta sin pérdida ---');
[0, 0.01, 9540000, 1500000.99, -175000, 2.29125].forEach(valor => {
    const ida = context.fmtMoney(valor);
    const vuelta = context.parseNumero(ida).valor;
    assertTrue(Math.abs(vuelta - valor) < 0.005, `fmtMoney → parseNumero conserva ${valor}`);
});

console.log('\n--- Redondeo contable ---');
assertEqual(context.redondear(2.675, 2), 2.68, 'redondear(2.675)');
assertEqual(context.redondear(1.005, 2), 1.01, 'redondear(1.005)');
assertEqual(context.redondear(-2.675, 2), -2.68, 'redondear(-2.675)');
assertEqual(context.redondear(1000.004, 2), 1000, 'redondear(1000.004)');

console.log('\n--- División protegida ---');
const conCero = context.divisionSegura(10, 0, 'divisor en cero');
assertTrue(conCero.valor === null && conCero.motivo === 'divisor en cero', 'Divisor en cero → null + motivo');
const normal = context.divisionSegura(10, 4);
assertTrue(normal.valor === 2.5 && normal.motivo === null, 'División válida');
const sinNumero = context.divisionSegura(null, 4);
assertTrue(sinNumero.valor === null && sinNumero.motivo !== null, 'Numerador ausente → null + motivo');

console.log('\n--- Coerción defensiva ---');
assertEqual(context.aNumero('1,000.00'), 1000, 'aNumero con texto formateado');
assertEqual(context.aNumero(null, 0), 0, 'aNumero(null)');
assertEqual(context.aNumero('abc', 7), 7, 'aNumero con texto inválido');
assertEqual(context.aNumero(12.5), 12.5, 'aNumero con número');

console.log('\n--- CSV: escape y análisis ---');
assertEqual(context.escaparCSV('Caja, y bancos'), '"Caja, y bancos"', 'Escape con coma');
assertEqual(context.escaparCSV('Con "comillas"'), '"Con ""comillas"""', 'Escape con comillas');
const filas = context.parsearCSV('id,cuenta\n5,"Caja, y bancos"\n10,"Linea\ncon salto"');
assertTrue(filas.length === 3, 'parsearCSV detecta 3 filas');
assertEqual(filas[1][1], 'Caja, y bancos', 'parsearCSV conserva la coma entre comillas');
assertEqual(filas[2][1], 'Linea\ncon salto', 'parsearCSV conserva el salto de línea entre comillas');

console.log(fallos === 0 ? '\nTodas las pruebas de formato pasaron.' : `\n${fallos} prueba(s) fallaron.`);
