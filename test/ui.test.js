const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

const dom = new JSDOM(html, {
    runScripts: 'dangerously',
    resources: 'usable',
    url: 'http://localhost:8000/'
});

const { window } = dom;
const { document } = window;

// Esperar a que los scripts se carguen
setTimeout(() => {
    let exitCode = 0;

    function check(condition, message) {
        if (condition) {
            console.log(`✓ ${message}`);
        } else {
            console.error(`❌ ${message}`);
            exitCode = 1;
        }
    }

    // Verificar menú
    const menuButtons = document.querySelectorAll('#main-menu button');
    check(menuButtons.length === 7, 'Hay 7 botones de menú');

    // Verificar módulo inicial
    const app = document.getElementById('app');
    check(app, 'Contenedor app existe');
    check(app.querySelector('h2'), 'Módulo inicial renderizado');
    check(app.innerHTML.includes('Captura y validación'), 'Módulo inicial es Captura');

    // ── Captura: el formato visual no altera el valor almacenado ────────
    const inputCxc = document.querySelector('#accounts-body input[data-id="10"][data-side="debe"]');
    check(inputCxc && inputCxc.value === '1,335,000.00', 'El campo muestra el importe en formato Panamá');
    check(inputCxc && inputCxc.type === 'text', 'El campo de captura es de texto (control del formato)');

    if (inputCxc) {
        inputCxc.value = '1,500,000.75';
        document.getElementById('save-capture').click();
        const guardado = JSON.parse(window.localStorage.getItem('altamira_data'));
        const cxc = guardado.accounts.find(a => a.id === 10);
        check(cxc.debe_2025 === 1500000.75, 'El valor almacenado es el número sin separadores');
        check(typeof cxc.debe_2025 === 'number', 'El dato almacenado conserva el tipo numérico');
    }

    // Un cero explícito se conserva como cero, no como campo vacío.
    const inputCaja = document.querySelector('#accounts-body input[data-id="5"][data-side="debe"]');
    if (inputCaja) {
        inputCaja.value = '0';
        document.getElementById('save-capture').click();
        const guardado = JSON.parse(window.localStorage.getItem('altamira_data'));
        check(guardado.accounts.find(a => a.id === 5).debe_2025 === 0, 'Un cero explícito se guarda como 0');
    }

    // Un importe con formato europeo se interpreta correctamente.
    const inputVentas = document.querySelector('#accounts-body input[data-id="50"][data-side="haber"]');
    if (inputVentas) {
        inputVentas.value = '9.540.000,50';
        document.getElementById('save-capture').click();
        const guardado = JSON.parse(window.localStorage.getItem('altamira_data'));
        check(guardado.accounts.find(a => a.id === 50).haber_2025 === 9540000.5, 'El formato europeo se interpreta sin truncar el importe');
    }

    // Un importe ilegible no se guarda: la captura se rechaza.
    if (inputVentas) {
        const inputVentas2 = document.querySelector('#accounts-body input[data-id="50"][data-side="haber"]');
        inputVentas2.value = 'abc';
        window.alert = () => {};
        document.getElementById('save-capture').click();
        const guardado = JSON.parse(window.localStorage.getItem('altamira_data'));
        check(guardado.accounts.find(a => a.id === 50).haber_2025 === 9540000.5, 'Un importe inválido no altera lo guardado');
    }

    // Simular navegación a Estado de resultados
    const incomeBtn = document.querySelector('[data-module="income"]');
    if (incomeBtn) {
        incomeBtn.click();
        check(app.innerHTML.includes('Estado de resultados'), 'Navegación a Estado de resultados funciona');
        check(app.innerHTML.includes('8,575,000.00'), 'Ventas netas 2024 con dos decimales');
        check(app.innerHTML.includes('9,311,000.50'), 'Ventas netas 2025 con dos decimales');
    }

    // Simular navegación a Razones
    const ratiosBtn = document.querySelector('[data-module="ratios"]');
    if (ratiosBtn) {
        ratiosBtn.click();
        check(app.innerHTML.includes('Razones financieras'), 'Navegación a Razones funciona');
        check(app.innerHTML.includes('Margen de utilidad'), 'Tabla de razones renderizada');
    }

    // Simular navegación a Análisis
    const analysisBtn = document.querySelector('[data-module="analysis"]');
    if (analysisBtn) {
        analysisBtn.click();
        check(app.innerHTML.includes('Análisis horizontal'), 'Navegación a Análisis funciona');
    }

    // Simular navegación a Indicadores
    const indicatorsBtn = document.querySelector('[data-module="indicators"]');
    if (indicatorsBtn) {
        indicatorsBtn.click();
        check(app.innerHTML.includes('Indicadores complementarios'), 'Navegación a Indicadores funciona');
        check(app.innerHTML.includes('Escudo fiscal'), 'Escudo fiscal renderizado');
    }

    console.log('\nPruebas de UI completadas.');
    process.exit(exitCode);
}, 1000);
