/* Pruebas del catálogo de cuentas y grupos: identificadores, alta y baja de
   cuentas, y efecto de una cuenta nueva en el balance. */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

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

function assertTrue(condicion, message) {
    if (!condicion) {
        console.error(`❌ ${message}`);
        process.exitCode = 1;
    } else {
        console.log(`✓ ${message}`);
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

const data = context.loadData();
const accounts = data.accounts;
const params = data.params;

console.log('\n--- Identificadores ---');

assertExact(context.siguienteIdCuenta(accounts), 51, 'El id siguiente es el del último id creado más uno');
assertExact(context.siguienteIdCuenta(accounts.filter(a => a.id !== 50)), 50,
    'El id se calcula sobre el id mayor, no sobre la cantidad de cuentas');
assertExact(context.siguienteIdCuenta([]), 1, 'Sin cuentas, el primer id es el 1');

const idGrupo = context.generarIdGrupo('Inversiones a corto plazo', data.grupos);
assertTrue(idGrupo === 'inversiones_a_corto_plazo', `El id del grupo se deriva del nombre (${idGrupo})`);
assertTrue(context.generarIdGrupo('Inversiones a corto plazo', data.grupos.concat([{ id: idGrupo }])) === 'inversiones_a_corto_plazo_2',
    'Un id de grupo repetido recibe un sufijo numérico');
assertTrue(context.generarIdGrupo('Activos intangibles', data.grupos) === 'activos_intangibles',
    'El id ignora tildes y mayúsculas');

console.log('\n--- Una cuenta nueva suma en su línea ---');

const balAntes = context.calcBalance(accounts, params, 2025);
const nueva = {
    id: context.siguienteIdCuenta(accounts),
    cuenta: 'Warrants por cobrar',
    grupo: 'activo_corriente',
    linea: 'cxc',
    signo: 1,
    naturaleza: 'D',
    saldo_2023: null,
    saldo_2024: 10000,
    debe_2025: 10000,
    haber_2025: 0
};
const conNueva = accounts.concat([nueva]);
const balDespues = context.calcBalance(conNueva, params, 2025);

assertExact(balDespues.cxcNetas - balAntes.cxcNetas, 10000,
    'La cuenta nueva entra en «Cuentas por cobrar netas»');
assertExact(balDespues.totalActivos - balAntes.totalActivos, 10000,
    'La cuenta nueva suma en el total de activos');
assertExact(balDespues.diferencia, balAntes.diferencia + 10000,
    'Un activo sin contrapartida descuadra el balance en la misma cantidad');

const conContrapartida = conNueva.concat([{
    id: 52,
    cuenta: 'Warrants por pagar',
    grupo: 'pasivo_corriente',
    linea: 'proveedores',
    signo: 1,
    naturaleza: 'H',
    saldo_2023: null,
    saldo_2024: 10000,
    debe_2025: 0,
    haber_2025: 10000
}]);
const balCuadrado = context.calcBalance(conContrapartida, params, 2025);
assertExact(balCuadrado.diferencia, 0, 'Con la contrapartida, el balance vuelve a cuadrar');
assertExact(balCuadrado.totalPasivosCapital - balAntes.totalPasivosCapital, 10000,
    'La contrapartida suma en pasivos y capital');

console.log('\n--- Una cuenta correctora resta ---');

const conCorrectora = accounts.concat([{
    id: 51,
    cuenta: 'Estimación para inventarios',
    grupo: 'correctora_cxc',
    linea: 'estimacion_cxc',
    signo: -1,
    naturaleza: 'H',
    saldo_2023: null,
    saldo_2024: 5000,
    debe_2025: 0,
    haber_2025: 5000
}]);
const balCorrectora = context.calcBalance(conCorrectora, params, 2025);
assertExact(balCorrectora.cxcNetas - balAntes.cxcNetas, -5000,
    'Una correctora con signo −1 reduce las cuentas por cobrar netas');
assertExact(balCorrectora.totalActivos - balAntes.totalActivos, -5000,
    'Una correctora reduce el total de activos');

console.log('\n--- Borrar una cuenta la saca de los estados ---');

const sinBorrada = accounts.filter(a => a.id !== 10);
const balSinCxc = context.calcBalance(sinBorrada, params, 2025);
assertExact(balAntes.cxcNetas - balSinCxc.cxcNetas, 1335000,
    'Al borrar la cuenta 10 desaparece de las cuentas por cobrar netas');
assertExact(balSinCxc.diferencia, -1335000, 'Al borrar una cuenta el balance descuadra en su importe');

console.log('\n--- Una cuenta de resultado entra en el estado de resultados ---');

const conGasto = accounts.concat([{
    id: 51,
    cuenta: 'Gasto por publicidad digital',
    grupo: 'gasto_operativo',
    linea: 'r_gastos_operativos',
    signo: 1,
    naturaleza: 'D',
    saldo_2023: null,
    saldo_2024: 10000,
    debe_2025: 0,
    haber_2025: 0
}]);
const incAntes = context.calcIncomeStatement(accounts, params, 2024);
const incDespues = context.calcIncomeStatement(conGasto, params, 2024);
assertExact(incDespues.gastosOperativos - incAntes.gastosOperativos, 10000,
    'La cuenta nueva suma en los gastos de operación');
assertExact(incDespues.utilidadNeta - incAntes.utilidadNeta, -7500,
    'La utilidad neta baja después del ISR');

console.log('\n--- Persistencia de cuentas y grupos agregados ---');

const guardado = {
    accounts: conNueva,
    grupos: data.grupos.concat([{ id: 'nuevo_grupo', nombre: 'Nuevo grupo', clase: 'activo', linea: 'caja' }]),
    params: data.params
};
context.saveData(guardado);
const recargado = context.loadData();
assertTrue(recargado.accounts.length === conNueva.length,
    `Las cuentas agregadas se conservan (${recargado.accounts.length})`);
assertTrue(recargado.accounts.some(a => a.id === 51 && a.cuenta === 'Warrants por cobrar'),
    'La cuenta agregada sobrevive a la recarga');
assertTrue(recargado.grupos.some(g => g.id === 'nuevo_grupo'), 'El grupo agregado sobrevive a la recarga');
assertTrue(recargado.accounts.every(a => a.linea && a.signo !== undefined),
    'Toda cuenta guardada tiene línea y signo');

console.log('\n--- Control de cuadre por año ---');

const validacion = context.validate(accounts, params);
assertExact(validacion.balanceDiff, 0, 'El balance 2025 cuadra');
assertExact(validacion.balanceDiff2024, 0, 'El balance 2024 cuadra');
assertExact(validacion.balanceDiff2023, 0, 'El balance 2023 cuadra');
assertTrue(validacion.alerts.some(a => a.type === 'success'), 'Sin descuadres, el validador lo dice');

console.log('\n--- El filtro de años del balance ---');

const bal23 = context.calcBalance(accounts, params, 2023);
assertExact(bal23.totalActivos, 6731000, 'El balance 2023 conserva el total de activos del caso');
assertExact(bal23.diferencia, 0, 'El balance 2023 cuadra');

console.log('\nPruebas del catálogo completadas.');
