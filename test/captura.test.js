const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');

/**
 * Pruebas de la captura: editar, guardar y recalcular.
 *
 * Se recorre el aplicativo como lo haría el usuario: se escribe un importe
 * en la tabla de cuentas, se pulsa «Guardar cambios» y se comprueba que el
 * dato queda persistido, que la interfaz lo vuelve a mostrar formateado y
 * que todos los módulos se recalculan con el valor nuevo.
 */

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

const dom = new JSDOM(html, {
    runScripts: 'dangerously',
    resources: 'usable',
    url: 'http://localhost:8000/'
});

const { window } = dom;
const { document } = window;

let exitCode = 0;

function check(condition, message, extra) {
    if (condition) {
        console.log(`✓ ${message}`);
    } else {
        console.error(`❌ ${message}${extra !== undefined ? ` → ${extra}` : ''}`);
        exitCode = 1;
    }
}

const app = document.getElementById('app');
const irA = modulo => document.querySelector(`[data-module="${modulo}"]`).click();
const texto = () => app.textContent;
const guardar = () => document.getElementById('save-capture').click();
const persistido = () => JSON.parse(window.localStorage.getItem('altamira_data'));

/** Campo de captura de una cuenta por id, año y lado. */
const campo = (id, year, side) => document.querySelector(
    `#accounts-body input[data-id="${id}"]` +
    (year ? `[data-year="${year}"]` : '') +
    (side ? `[data-side="${side}"]` : '')
);

setTimeout(() => {
    console.log('\n--- Los campos son editables ---');
    const cxc = campo(10, 2025, 'debe');
    check(!!cxc, 'El campo de la cuenta 10 existe');
    check(cxc.tagName === 'INPUT' && !cxc.readOnly && !cxc.disabled, 'El campo es editable');
    check(cxc.value === '1,335,000.00', 'Muestra el importe en formato Panamá', cxc.value);
    check(!document.getElementById('param-acciones').readOnly, 'Los parámetros son editables');
    check(app.innerHTML.includes('Balance 2024 cuadrado') && app.innerHTML.includes('Balance 2023 cuadrado'),
        'Con el caso base, los balances de 2024 y 2023 se declaran cuadrados');
    check(app.innerHTML.includes('Activos 6,985,250.00 = pasivos y capital 6,985,250.00'),
        'El control muestra los dos lados de la igualdad');

    console.log('\n--- Editar y guardar ---');
    cxc.value = '1,435,000.00';
    guardar();
    const guardado = persistido();
    check(guardado.accounts.find(a => a.id === 10).debe_2025 === 1435000,
        'El importe editado se guarda como número');
    check(typeof guardado.accounts.find(a => a.id === 10).debe_2025 === 'number',
        'El dato guardado conserva el tipo numérico');
    check(campo(10, 2025, 'debe').value === '1,435,000.00',
        'El campo se vuelve a mostrar formateado tras guardar');
    check(texto().includes('Asistente de descuadre'), 'Aparece el asistente de descuadre');
    check(texto().includes('Caja y bancos'), 'El asistente propone la contrapartida en caja');

    console.log('\n--- Todo se recalcula ---');
    irA('balance');
    check(texto().includes('7,893,750.00'), 'El balance recalcula los activos de 2025');
    check(texto().includes('Balance 2025 descuadrado'), 'El módulo 3 avisa del descuadre');

    irA('cashflow');
    check(texto().includes('-367,000.00'), 'El flujo recalcula la variación de cuentas por cobrar');
    check(texto().includes('94,500.00'), 'El flujo recalcula el flujo de operación');

    irA('ratios');
    check(texto().includes('6.67'), 'La rotación de cuentas por cobrar se recalcula');

    irA('indicators');
    check(texto().includes('53.94'), 'El periodo promedio de cobranza se recalcula');
    check(texto().includes('231,125'), 'El capital inmovilizado se recalcula');

    irA('analysis');
    check(texto().includes('1,435,000.00'), 'El análisis por cuenta refleja el importe nuevo');

    irA('questions');
    check(/cuentas por cobrar/i.test(texto()), 'Las siete respuestas se regeneran con las cifras nuevas');

    console.log('\n--- Editar un saldo de 2024 ---');
    irA('capture');
    const ventas24 = campo(50, 2024);
    check(!!ventas24, 'Existe el campo de saldo 2024 de la cuenta 50');
    ventas24.value = '8,850,000.00';
    guardar();
    check(persistido().accounts.find(a => a.id === 50).saldo_2024 === 8850000, 'El saldo 2024 se guarda');
    irA('income');
    check(texto().includes('8,675,000.00'), 'Las ventas netas de 2024 se recalculan');

    console.log('\n--- El control de los balances anteriores ---');
    irA('capture');
    check(app.innerHTML.includes('Control de los balances anteriores'), 'La tarjeta explica qué es');
    // +100,000 de ventas en 2024 suben la utilidad neta en 75,000 (después
    // del 25 % de ISR) y con ella las utilidades retenidas: los activos no
    // cambian, así que el balance se abre en 75,000.
    check(app.innerHTML.includes('Balance 2024 descuadrado en 75,000.00'),
        'El balance de 2024 avisa del descuadre con su importe');
    check(app.innerHTML.includes('Activos 6,985,250.00 ≠ pasivos y capital 7,060,250.00'),
        'Se muestran los dos lados desiguales de la igualdad');
    check(app.innerHTML.includes('Balance 2023 cuadrado'), 'El balance de 2023 sigue cuadrado');
    check(!/diferencia 0\.00/.test(app.innerHTML),
        'Un control que cuadra se declara cuadrado, no como «diferencia 0.00»');

    console.log('\n--- Editar un parámetro ---');
    irA('capture');
    document.getElementById('param-acciones').value = '250,000';
    guardar();
    check(persistido().params.acciones === 250000, 'El número de acciones se guarda');
    irA('indicators');
    check(texto().includes('0.83'), 'La utilidad por acción se recalcula con las acciones nuevas');

    console.log('\n--- Importes inválidos y vacíos ---');
    irA('capture');
    const ventas = campo(50, 2025, 'haber');
    const antes = persistido().accounts.find(a => a.id === 50).haber_2025;
    ventas.value = 'abc';
    window.alert = () => {};
    guardar();
    check(persistido().accounts.find(a => a.id === 50).haber_2025 === antes,
        'Un importe ilegible no altera lo guardado');
    check(campo(50, 2025, 'haber').classList.contains('input-error'),
        'El campo inválido se marca en rojo');

    ventas.value = '';
    guardar();
    check(persistido().accounts.find(a => a.id === 50).haber_2025 === 0,
        'Un campo vacío en 2025 se guarda como cero');

    const cxc24 = campo(10, 2024);
    cxc24.value = '';
    guardar();
    check(persistido().accounts.find(a => a.id === 10).saldo_2024 === null,
        'Un campo vacío en 2024 se guarda como «sin dato»');

    console.log('\n--- La barra de descuadre acompaña a los demás módulos ---');
    irA('balance');
    check(app.querySelector('.banner-descuadre') !== null,
        'El módulo 3 muestra la barra de descuadre');
    check(texto().includes('Ir a la captura'), 'La barra ofrece ir a la captura');

    console.log('\n--- No se pierde lo que no se guardó ---');
    irA('capture');
    let preguntar = false;
    window.confirm = () => { preguntar = true; return false; };   // el usuario no quiere guardar

    // Sin cambios pendientes no se pregunta nada.
    irA('balance');
    check(!preguntar, 'Sin cambios pendientes no se interrumpe al cambiar de módulo');
    irA('capture');

    campo(10, 2025, 'debe').value = '1,300,000.00';
    irA('balance');
    check(preguntar, 'Al salir con cambios sin guardar se pregunta al usuario');
    check(persistido().accounts.find(a => a.id === 10).debe_2025 !== 1300000,
        'Si el usuario no guarda, el dato guardado no cambia');

    // Si el usuario acepta guardar, el cambio se conserva.
    irA('capture');
    window.confirm = () => true;
    campo(10, 2025, 'debe').value = '1,300,000.00';
    irA('balance');
    check(persistido().accounts.find(a => a.id === 10).debe_2025 === 1300000,
        'Si el usuario acepta guardar, el cambio se conserva');

    console.log('\n--- Restaurar el caso base ---');
    window.confirm = () => true;
    irA('capture');
    document.getElementById('reset-capture').click();
    const restaurado = persistido();
    check(!restaurado || restaurado.accounts.find(a => a.id === 10).debe_2025 === 1335000,
        '«Restaurar caso base» devuelve los datos originales');
    check(campo(10, 2025, 'debe').value === '1,335,000.00',
        'El campo vuelve a mostrar el valor original');

    console.log('\nPruebas de captura completadas.');
    process.exit(exitCode);
}, 1200);
