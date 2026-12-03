/* Pruebas de la guía de interpretación de las razones (módulo 5).
 *
 * Verifica que la guía exista, que cubra las 13 razones y las 4 categorías,
 * y que la lectura del caso se redacte con las cifras calculadas.
 */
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

    // ── Ir al módulo 5 ────────────────────────────────────────────────────
    const botonRazones = document.querySelector('#main-menu button[data-module="ratios"]');
    check(!!botonRazones, 'El menú tiene el módulo de razones');
    if (botonRazones) botonRazones.click();

    const app = document.getElementById('app');
    check(app.innerHTML.includes('Razones financieras y sistema Du Pont'), 'El módulo de razones se carga');

    // ── La guía existe y está desplegada ─────────────────────────────────
    const guia = app.querySelector('.guia');
    check(!!guia, 'La guía de interpretación está presente');
    check(guia && guia.open, 'La guía viene desplegada');

    // ── Cobertura de las 13 razones ──────────────────────────────────────
    const items = app.querySelectorAll('.guia__item');
    check(items.length === 13, `La guía explica las 13 razones (${items.length})`);

    const categorias = app.querySelectorAll('.guia__cat');
    check(categorias.length === 4, `La guía recorre las 4 categorías (${categorias.length})`);

    const titulos = Array.from(app.querySelectorAll('.guia__item-name')).map(el => el.textContent.trim());
    const esperados = [
        'Margen de utilidad', 'ROA', 'ROE',
        'Rotación de CxC', 'Periodo promedio de cobranza', 'Rotación de inventario',
        'Rotación de activos fijos', 'Rotación de activos totales',
        'Razón circulante', 'Razón rápida',
        'Deudas a activos totales', 'Rotación del interés ganado', 'Cobertura de cargos fijos'
    ];
    esperados.forEach(nombre => {
        check(titulos.includes(nombre), `La guía incluye «${nombre}»`);
    });

    // ── Cada razón explica qué mide y por qué se usa ────────────────────
    let conMide = 0, conPara = 0, conLectura = 0;
    items.forEach(item => {
        const etiquetas = Array.from(item.querySelectorAll('.guia__row dt')).map(dt => dt.textContent.trim());
        if (etiquetas.includes('Qué mide')) conMide++;
        if (etiquetas.includes('Por qué se usa')) conPara++;
        if (etiquetas.includes('Lectura en el caso')) conLectura++;
        check(!!item.querySelector('.guia__formula'), 'Cada razón muestra su fórmula');
    });
    check(conMide === 13, `Las 13 razones declaran qué miden (${conMide})`);
    check(conPara === 13, `Las 13 razones declaran por qué se usan (${conPara})`);
    check(conLectura === 13, `Las 13 razones traen lectura del caso (${conLectura})`);

    // ── La lectura usa las cifras calculadas ────────────────────────────
    const textos = app.querySelector('.guia__body').textContent;
    check(textos.includes('2.24'), 'La lectura cita el margen neto de 2025');
    check(textos.includes('5.34'), 'La lectura cita el margen neto de 2024');
    check(textos.includes('50.07'), 'La lectura cita el PPC de 2025');
    check(textos.includes('9,311,000') || textos.includes('9,311,000.00'), 'La lectura cita las ventas netas');
    check(!textos.includes('undefined') && !textos.includes('NaN'),
        'La lectura no contiene valores indefinidos');

    // ── El semáforo de la guía coincide con el de la tabla ───────────────
    const dots = app.querySelectorAll('.guia__val--estado .status-dot');
    check(dots.length === 13, `Cada razón muestra su semáforo (${dots.length})`);
    const desfavorables = Array.from(dots).filter(d => d.className.includes('status-unfavorable')).length;
    check(desfavorables === 13, `Las 13 razones de 2025 quedan desfavorables (${desfavorables})`);

    if (exitCode === 0) console.log('\nPruebas de la guía completadas.');
    process.exit(exitCode);
}, 1500);
