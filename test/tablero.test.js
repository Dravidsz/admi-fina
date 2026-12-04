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

window.TextEncoder = TextEncoder;

// Los lienzos se dibujan cuando el módulo ya está en la pantalla: la
// prueba espera un poco más que la de interfaz para que el tablero se arme.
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

    const app = document.getElementById('app');

    // ── Módulo 9: el tablero se abre ────────────────────────────────────
    const boton = document.querySelector('[data-module="dashboard"]');
    check(!!boton, 'El menú tiene el módulo 9');
    boton.click();

    check(app.textContent.includes('Tablero de gráficos'),
        'El tablero de gráficos se renderiza');
    check(app.textContent.includes('9. Tablero de gráficos'),
        'El encabezado numera el módulo');

    // Los lienzos se dibujan cuando el módulo ya está en la pantalla: la
    // comprobación de los gráficos espera un instante.
    setTimeout(() => {
        // ── Indicadores ──────────────────────────────────────────────────
        const indicadores = app.querySelectorAll('.kpi');
        check(indicadores.length === 6, `Hay 6 indicadores (hay ${indicadores.length})`);

        const textoIndicadores = app.querySelector('.kpi-strip').textContent;
        check(textoIndicadores.includes('9,311,000.00'),
            'El primer indicador trae las ventas netas de 2025');
        check(textoIndicadores.includes('208,500.00'),
            'El indicador de utilidad trae la utilidad neta de 2025');
        check(textoIndicadores.includes('7,793,750.00'),
            'El indicador de activos trae el total de activos de 2025');
        check(textoIndicadores.includes('5.95%'),
            'El indicador de ROE trae el retorno sobre el capital');

        // La variación de las ventas es favorable: el chip lo dice.
        const chip = app.querySelector('.kpi-strip .chip');
        check(chip && chip.classList.contains('chip--favorable'),
            'El chip de variación marca las ventas como favorables');

        // ── Gráficos ─────────────────────────────────────────────────────
        const lienzos = app.querySelectorAll('canvas');
        check(lienzos.length === 10, `El tablero dibuja 10 gráficos (hay ${lienzos.length})`);

        const ids = [...app.querySelectorAll('.canvas-container, .donut-chart')].map(el => el.id);
        ['chart-cascada-resultados', 'chart-balance-linea', 'chart-razones-pct', 'chart-caja-cascada']
            .forEach(id => {
                check(ids.indexOf(id) >= 0, `El gráfico «${id}» está en el tablero`);
            });

        // El anillo lleva su leyenda escrita en HTML.
        const leyendas = app.querySelectorAll('.donut-legend li');
        check(leyendas.length === 6,
            `Los dos anillos suman seis elementos de leyenda (hay ${leyendas.length})`);

        // Las lecturas del tablero citan cifras del motor.
        const lectura = app.querySelector('.chart-card__lectura').textContent;
        check(/USD|9,311,000|208,500/.test(lectura),
            'La lectura del gráfico cita las cifras calculadas');

        // ── Los gráficos se registran para redibujarse al cambiar el ancho ──
        const registrados = window.eval('graficos.size');
        check(registrados >= 10, `Los gráficos quedan registrados para el redibujo (hay ${registrados})`);

        console.log('\nPruebas del tablero de gráficos completadas.');
        process.exit(exitCode);
    }, 300);
}, 1200);
