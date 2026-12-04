const fs = require('fs');
const vm = require('vm');
const path = require('path');

/* =========================================================================
   test/excel.test.js — La descarga de la información a Excel.

   El aplicativo arma un libro real de Excel (.xlsx: un ZIP con partes XML)
   sin dependencias externas. Estas pruebas comprueban tres cosas:

     1 · Que el libro generado sea un ZIP válido con las partes que Excel
         espera y con las hojas que corresponden a cada módulo.
     2 · Que los importes viajen como NÚMEROS y no como texto: la hoja de
         cálculo tiene que poder sumarlos, compararlos y graficarlos.
     3 · Que la descarga global reúna el resumen y las hojas de los ocho
         módulos, sin repetir nombres de hoja.

   Las pruebas corren sobre el caso base del parcial (js/data.js), sin
   necesidad del servidor.
   ========================================================================= */

// ── Entorno de ejecución ──────────────────────────────────────────────────

const storage = {};
const localStorageMock = {
    getItem: (key) => (key in storage ? storage[key] : null),
    setItem: (key, value) => { storage[key] = value; },
    removeItem: (key) => { delete storage[key]; }
};

const sandbox = {
    localStorage: localStorageMock,
    // app.js sólo se registra al final: no necesita un DOM real para cargar.
    document: { addEventListener: () => {} },
    window: {},
    console,
    TextEncoder
};

const context = vm.createContext(sandbox);

function runFile(file) {
    const code = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    vm.runInContext(code, context);
}

runFile('js/format.js');
runFile('js/data.js');
runFile('js/guia.js');
runFile('js/engine.js');
runFile('js/analysis.js');
runFile('js/excel.js');
runFile('js/hojas.js');
runFile('js/app.js');

/** Evalúa una expresión dentro del contexto de la aplicación. */
function evaluar(expresion) {
    return vm.runInContext(expresion, context);
}

let exitCode = 0;

function check(condicion, mensaje) {
    if (condicion) {
        console.log(`✓ ${mensaje}`);
    } else {
        console.error(`❌ ${mensaje}`);
        exitCode = 1;
    }
}

/* ── Lector de ZIP (método «store», el que usa el generador) ───────────── */

/**
 * Extrae las partes de un ZIP sin comprimir.
 *
 * @param {Uint8Array} bytes  Contenido del archivo .xlsx.
 * @returns {Object} Mapa nombre de parte → contenido de texto.
 */
function leerZip(bytes) {
    const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const partes = {};
    let offset = 0;
    while (offset + 30 <= bytes.length) {
        if (vista.getUint32(offset, true) !== 0x04034b50) break;
        const metodo = vista.getUint16(offset + 8, true);
        const tamComprimido = vista.getUint32(offset + 18, true);
        const tamNombre = vista.getUint16(offset + 26, true);
        const tamExtra = vista.getUint16(offset + 28, true);
        const nombre = Buffer.from(bytes.subarray(offset + 30, offset + 30 + tamNombre)).toString('utf8');
        const inicio = offset + 30 + tamNombre + tamExtra;
        if (metodo === 0) {
            partes[nombre] = Buffer.from(bytes.subarray(inicio, inicio + tamComprimido)).toString('utf8');
        }
        offset = inicio + tamComprimido;
    }
    return partes;
}

/** Nombres de las hojas declaradas en `xl/workbook.xml`. */
function nombresDeHoja(libro) {
    const xml = libro['xl/workbook.xml'] || '';
    const nombres = [];
    const patron = /<sheet name="([^"]*)"/g;
    let m;
    while ((m = patron.exec(xml)) !== null) nombres.push(m[1]);
    return nombres;
}

/**
 * Comprueba que un fragmento XML está bien formado: etiquetas emparejadas y
 * ningún elemento dentro de la etiqueta de apertura.
 *
 * No es un parser completo, pero detecta el error que inutiliza un archivo
 * de Excel: un hijo —como la alineación de una celda— colocado entre los
 * atributos de su padre.
 */
function xmlBienFormado(xml) {
    const pila = [];
    const patron = /<\/?([A-Za-z_][\w.:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g;
    let m;
    while ((m = patron.exec(xml)) !== null) {
        const [etiqueta, nombre, resto, cierre] = m;
        if (resto.includes('<')) return false;   // un hijo dentro de la etiqueta
        if (etiqueta.startsWith('</')) {
            if (pila.pop() !== nombre) return false;
        } else if (!cierre) {
            pila.push(nombre);
        }
    }
    return pila.length === 0;
}

/* ── Contexto de exportación ────────────────────────────────────────────── */

const CTX = `
    (function () {
        const data = loadData();
        const accounts = data.accounts;
        const params = data.params;
        const cashflow = calcCashFlow(accounts, params);
        return {
            accounts: accounts,
            params: params,
            inc24: calcIncomeStatement(accounts, params, 2024),
            inc25: calcIncomeStatement(accounts, params, 2025),
            bal24: calcBalance(accounts, params, 2024),
            bal25: calcBalance(accounts, params, 2025),
            cf24: cashflow[2024],
            cf25: cashflow[2025],
            ratios: calcRatios(accounts, params),
            dupont: calcDuPont(accounts, params),
            indicators: calcIndicators(accounts, params),
            aniosBalance: [2023, 2024, 2025]
        };
    })()
`;

const ctx = evaluar(CTX);
// El contexto de exportación pasa a ser una global de la aplicación, para
// poder consultarlo desde el navegador de pruebas con una sola línea.
sandbox.ctx = ctx;

console.log('\n--- Hojas por módulo ---');

const MODULOS = ['capture', 'income', 'balance', 'cashflow', 'ratios', 'analysis', 'indicators', 'questions', 'dashboard'];

MODULOS.forEach(modulo => {
    const hojas = evaluar(`hojasDelModulo(${JSON.stringify(modulo)}, ctx)`);
    check(Array.isArray(hojas) && hojas.length > 0,
        `El módulo «${modulo}» produce ${hojas ? hojas.length : 0} hoja(s)`);
    hojas.forEach(hoja => {
        check(typeof hoja.nombre === 'string' && hoja.nombre.length > 0 && hoja.nombre.length <= 31,
            `La hoja «${hoja.nombre}» tiene un nombre válido para Excel`);
        check(Array.isArray(hoja.filas) && hoja.filas.length > 0,
            `La hoja «${hoja.nombre}» tiene contenido`);
    });
});

check(evaluar('hojasDelModulo("no-existe", ctx).length') === 0,
    'Un módulo inexistente no produce hojas');

console.log('\n--- Las hojas que el usuario pidió poder descargar ---');

const hojasResultado = evaluar('hojasDelModulo("income", ctx)');
check(hojasResultado[0].nombre === '2. Estado de resultados',
    'El estado de resultados se exporta con su propio nombre de hoja');

const textoHojaResultado = hojasResultado[0].filas
    .flatMap(f => f.celdas.map(c => (c && c.t === 's' ? c.v : '')))
    .join(' | ');
['Ventas brutas', 'Ventas netas', 'Costo de ventas', 'Utilidad bruta',
    'Utilidad de operación (UAII)', 'Utilidad antes de impuestos', 'ISR del periodo',
    'Utilidad neta'].forEach(partida => {
    check(textoHojaResultado.includes(partida), `El estado de resultados incluye «${partida}»`);
});

const hojasBalance = evaluar('hojasDelModulo("balance", ctx)');
const textoHojaBalance = hojasBalance[0].filas
    .flatMap(f => f.celdas.map(c => (c && c.t === 's' ? c.v : '')))
    .join(' | ');
['Total activos', 'Total pasivos', 'Capital contable',
    'Total pasivos y capital', 'Retenidas al cierre'].forEach(partida => {
    check(textoHojaBalance.includes(partida), `El balance incluye «${partida}»`);
});

const hojasAnalisis = evaluar('hojasDelModulo("analysis", ctx)');
check(hojasAnalisis.length === 3, 'El análisis horizontal y vertical produce tres hojas');
check(hojasAnalisis.some(h => h.nombre.includes('Resultado H y V')),
    'Hay una hoja del análisis H y V sobre el estado de resultados');
check(hojasAnalisis.some(h => h.nombre.includes('Balance H y V')),
    'Hay una hoja del análisis H y V sobre el balance');
check(hojasAnalisis.some(h => h.nombre.includes('Detalle por cuenta')),
    'Hay una hoja con el detalle de las 50 cuentas');

const detalle = hojasAnalisis.find(h => h.nombre.includes('Detalle por cuenta'));
const filasDetalle = detalle.filas.filter(f => f.celdas[0] && f.celdas[0].t === 'n');
check(filasDetalle.length === 50, `El detalle por cuenta trae las 50 cuentas (trae ${filasDetalle.length})`);

console.log('\n--- El libro de Excel ---');

const bytes = evaluar('construirXLSX(hojasCompletas(ctx))');
check(ArrayBuffer.isView(bytes) && bytes.length > 0, 'El libro se genera con contenido');
check(bytes[0] === 0x50 && bytes[1] === 0x4B, 'El archivo empieza con la firma de un ZIP (PK)');

const libro = leerZip(bytes);
['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml',
    'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/worksheets/sheet1.xml']
    .forEach(parte => {
        check(Object.prototype.hasOwnProperty.call(libro, parte), `El paquete incluye ${parte}`);
    });

const nombres = nombresDeHoja(libro);
check(nombres[0] === 'Resumen', 'La primera hoja es el resumen financiero');
check(Object.keys(libro).every(parte => xmlBienFormado(libro[parte])),
    'Todas las partes XML del paquete están bien formadas');
check(xmlBienFormado(libro['xl/styles.xml']),
    'Los estilos de Excel están bien formados (la alineación es un hijo del <xf>)');check(nombres.length === 1 + MODULOS.reduce((n, m) => {
    const hs = evaluar(`hojasDelModulo(${JSON.stringify(m)}, ctx)`);
    return n + hs.length;
}, 0), `El libro completo tiene ${nombres.length} hojas`);
check(new Set(nombres).size === nombres.length, 'No hay dos hojas con el mismo nombre');
check(nombres.every(n => n.length <= 31), 'Todos los nombres caben en 31 caracteres');
check(nombres.includes('2. Estado de resultados'), 'El libro incluye el estado de resultados');
check(nombres.includes('3. Balance general'), 'El libro incluye el balance');
check(nombres.includes('6c. Detalle por cuenta'), 'El libro incluye el detalle del análisis por cuenta');

console.log('\n--- Los importes viajan como números ---');

// La hoja 3 del libro completo es el estado de resultados.
const hojaResultado = libro['xl/worksheets/sheet3.xml'] || '';
const ventasNetas = ctx.inc24.ventasNetas;
check(hojaResultado.includes(`<v>${ventasNetas}</v>`),
    `Las ventas netas de 2024 (${ventasNetas}) están escritas como número, no como texto`);
check(!hojaResultado.includes(`>${ventasNetas.toLocaleString('en-US')}<`),
    'El importe no viaja con los separadores del formato Panamá');

const celdaNumero = hojaResultado.match(/<c r="B\d+" s="\d+"><v>-?\d+(\.\d+)?<\/v><\/c>/);
check(celdaNumero !== null, 'Las celdas de importe son celdas numéricas de Excel');

// Un porcentaje se escribe como fracción: el formato lo pone Excel.
const hojaRazones = libro['xl/worksheets/sheet6.xml'] || '';
const celdaPct = hojaRazones.match(/<c r="D\d+" s="5"><v>-?\d+(\.\d+)?<\/v><\/c>/);
check(celdaPct !== null, 'Las razones en porcentaje se escriben como número con formato de porcentaje');

console.log('\n--- El balance exporta los años seleccionados ---');

const ctxDosAnios = evaluar('Object.assign({}, ctx, { aniosBalance: [2024, 2025] })');
sandbox.ctxDosAnios = ctxDosAnios;
const balanceDosAnios = evaluar('hojaBalance(ctxDosAnios)');
const encabezado = balanceDosAnios.filas.find(f => f.celdas[0] && f.celdas[0].v === 'Partida');
check(encabezado && encabezado.celdas[1].v === '2024' && encabezado.celdas[2].v === '2025',
    'Con dos años seleccionados, el balance trae sólo esas columnas');
check(encabezado && encabezado.celdas.length === 5,
    'El balance trae la partida, los dos años, la variación y el porcentaje');

console.log('\n--- El nombre del archivo ---');

const nombre = evaluar("nombreArchivoSeguro('Altamira: estado de resultados / 2025.xlsx')");
check(nombre === 'Altamira- estado de resultados - 2025.xlsx' || !/[:\\/]/.test(nombre),
    'El nombre del archivo no lleva caracteres que el sistema operativo rechaza');

console.log('\n--- Las hojas no dependen de la pantalla ---');

// Las hojas se arman con el motor: cambiar una cuenta cambia el libro.
const ctxEditado = evaluar(`(function () {
    const data = loadData();
    const accounts = data.accounts.map(a => a.id === 50
        ? Object.assign({}, a, { haber_2025: 10000000 })
        : a);
    const params = data.params;
    const cashflow = calcCashFlow(accounts, params);
    return {
        accounts: accounts, params: params,
        inc24: calcIncomeStatement(accounts, params, 2024),
        inc25: calcIncomeStatement(accounts, params, 2025),
        bal24: calcBalance(accounts, params, 2024),
        bal25: calcBalance(accounts, params, 2025),
        cf24: cashflow[2024], cf25: cashflow[2025],
        ratios: calcRatios(accounts, params),
        dupont: calcDuPont(accounts, params),
        indicators: calcIndicators(accounts, params),
        aniosBalance: [2023, 2024, 2025]
    };
})()`);
check(ctxEditado.inc25.ventasNetas !== ctx.inc25.ventasNetas,
    'Cambiar una cuenta de la captura cambia las cifras del contexto de exportación');

sandbox.ctxEditado = ctxEditado;
const libroEditado = leerZip(evaluar('construirXLSX(hojasDelModulo("income", ctxEditado))'));
const hojaEditada = libroEditado['xl/worksheets/sheet1.xml'] || '';
check(hojaEditada.includes(`<v>${ctxEditado.inc25.ventasNetas}</v>`),
    'El libro sale con la cifra editada, no con la de la pantalla');

if (exitCode === 0) {
    console.log('\n✓ Todas las pruebas de exportación a Excel pasaron.\n');
} else {
    console.error('\n❌ Hay pruebas de exportación que fallaron.\n');
}

process.exitCode = exitCode;
