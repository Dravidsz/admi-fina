/**
 * Verificación en navegadores reales.
 *
 * Las pruebas de `ui.test.js` y `captura.test.js` corren en jsdom: eso
 * comprueba la lógica del aplicativo, pero no la mano de cada motor. Este
 * archivo abre el sitio en navegadores de verdad —Chromium y Firefox, que
 * comparten el motor con Chrome, Edge y Brave— y comprueba lo que solo se
 * ve en un navegador:
 *
 *   · que cada módulo abra en su propia dirección y con su propio título;
 *   · que el menú y el historial del navegador funcionen;
 *   · que la captura se guarde y sobreviva a una recarga;
 *   · que los gráficos se dibujen a la resolución real de la pantalla;
 *   · que no aparezca ningún error en la consola.
 *
 * Necesita el sitio levantado. Por omisión espera el servidor de desarrollo
 * en el puerto 8000; contra el sitio publicado se indica la dirección:
 *
 *     node test/navegadores.test.js
 *     BASE_URL=http://127.0.0.1:8080 node test/navegadores.test.js
 *
 * Si Playwright no está instalado, la prueba se salta con un aviso: no es
 * un fallo del aplicativo, es que falta una herramienta opcional.
 */
const BASE = (process.env.BASE_URL || 'http://localhost:8000').replace(/\/+$/, '');

// El sitio publicado está en un servidor remoto: la red puede tardar más
// que en local, y un tiempo de espera corto daría fallos falsos.
const ESPERA = parseInt(process.env.ESPERA || '60000', 10);

let playwright;
try {
    playwright = require('playwright');
} catch (e) {
    console.log('· Playwright no está instalado: se salta la verificación en navegadores.');
    console.log('  Para activarla:  npm install --save-dev playwright && npx playwright install chromium firefox');
    process.exit(0);
}

const MODULOS_POR_DEFECTO = [
    { clave: 'capture', numero: 1, titulo: 'QBITEC', tituloExacto: true },
    { clave: 'income', numero: 2, titulo: 'Estado de resultados 2024 y 2025' },
    { clave: 'balance', numero: 3, titulo: 'Balance comparativo 2023, 2024 y 2025' },
    { clave: 'cashflow', numero: 4, titulo: 'Flujo de efectivo por el método indirecto' },
    { clave: 'ratios', numero: 5, titulo: 'Razones financieras y sistema Du Pont' },
    { clave: 'analysis', numero: 6, titulo: 'Análisis horizontal y vertical de cuentas' },
    { clave: 'indicators', numero: 7, titulo: 'Indicadores complementarios del caso Altamira' },
    { clave: 'questions', numero: 8, titulo: 'Preguntas de análisis: las siete consignas del parcial' }
];

/** Dirección pública de un módulo. El primero vive en la raíz del sitio. */
function urlDeModulo(numero) {
    return numero === 1 ? BASE + '/' : `${BASE}/modulo/${numero}/`;
}

let fallos = 0;
let pruebas = 0;

function comprobar(condicion, mensaje) {
    pruebas++;
    if (condicion) {
        console.log(`✓ ${mensaje}`);
    } else {
        console.error(`❌ ${mensaje}`);
        fallos++;
    }
}

/** Navegadores disponibles en esta máquina. */
function navegadoresDisponibles() {
    const lista = [];
    try {
        lista.push({ nombre: 'Chromium', tipo: playwright.chromium });
    } catch (e) { /* sin Chromium */ }
    try {
        lista.push({ nombre: 'Firefox', tipo: playwright.firefox });
    } catch (e) { /* sin Firefox */ }
    return lista;
}

/**
 * Lista de módulos del sitio.
 *
 * Se lee de `SITE_CONFIG`, que es la fuente de verdad del aplicativo: así
 * la prueba sigue funcionando cuando se añade un módulo nuevo, sin tener
 * que tocarla. Si la página no expone la configuración —porque se está
 * probando una versión antigua— se usa la lista de reserva.
 */
async function leerModulos(browser) {
    const contexto = await browser.newContext();
    const pagina = await contexto.newPage();
    pagina.setDefaultNavigationTimeout(ESPERA);
    pagina.setDefaultTimeout(ESPERA);
    try {
        await pagina.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
        const configuracion = await pagina.evaluate(() => {
            if (!window.SITE_CONFIG) return null;
            const salida = [];
            for (const clave of Object.keys(window.SITE_CONFIG.modulos)) {
                const m = window.SITE_CONFIG.modulos[clave];
                salida.push({ clave, numero: m.numero, titulo: m.titulo });
            }
            return salida;
        });
        await contexto.close();
        if (!configuracion || configuracion.length === 0) return MODULOS_POR_DEFECTO;
        return configuracion.map(m => ({
            clave: m.clave,
            numero: m.numero,
            titulo: m.clave === 'capture' ? 'QBITEC' : m.titulo,
            tituloExacto: m.clave === 'capture'
        }));
    } catch (e) {
        await contexto.close();
        return MODULOS_POR_DEFECTO;
    }
}

async function verificarPagina(browser, modulo) {
    const contexto = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const pagina = await contexto.newPage();
    pagina.setDefaultNavigationTimeout(ESPERA);
    pagina.setDefaultTimeout(ESPERA);

    const errores = [];
    pagina.on('console', (msg) => {
        if (msg.type() === 'error') errores.push(msg.text());
    });
    pagina.on('pageerror', (e) => errores.push(String(e.message)));

    await pagina.goto(urlDeModulo(modulo.numero), { waitUntil: 'networkidle' });
    await pagina.waitForSelector('#app h2', { timeout: 15000 });

    const titulo = await pagina.title();
    const canonical = await pagina.getAttribute('link[rel="canonical"]', 'href');
    const descripcion = await pagina.getAttribute('meta[name="description"]', 'content');
    const encabezado = await pagina.textContent('#app h2');
    const activo = await pagina.getAttribute('#main-menu button.active', 'data-module');

    comprobar(titulo.includes(modulo.titulo), `El título del módulo ${modulo.numero} es el suyo («${titulo}»)`);
    if (modulo.tituloExacto) {
        comprobar(titulo.startsWith('QBITEC'), 'La portada se titula con el nombre del aplicativo');
    }
    comprobar(!!canonical && canonical.startsWith(BASE), `El módulo ${modulo.numero} declara su canonical`);
    comprobar(!!descripcion && descripcion.length > 80, `El módulo ${modulo.numero} tiene descripción`);
    comprobar(!!encabezado && encabezado.trim().length > 0, `El módulo ${modulo.numero} dibuja su contenido`);
    comprobar(activo === modulo.clave, `El menú marca el módulo ${modulo.numero} como activo`);
    comprobar(errores.length === 0, `El módulo ${modulo.numero} no deja errores en la consola` +
        (errores.length ? ` (${errores[0]})` : ''));

    await contexto.close();
}

async function verificarNavegacion(browser) {
    const contexto = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const pagina = await contexto.newPage();
    pagina.setDefaultNavigationTimeout(ESPERA);
    pagina.setDefaultTimeout(ESPERA);
    const errores = [];
    pagina.on('pageerror', (e) => errores.push(String(e.message)));

    await pagina.goto(BASE + '/', { waitUntil: 'networkidle' });
    await pagina.waitForSelector('#app h2');

    // El menú cambia de módulo, la dirección y el título.
    await pagina.click('button[data-module="ratios"]');
    await pagina.waitForFunction(() => location.pathname.endsWith('/modulo/5/'), null, { timeout: 5000 });
    comprobar(true, 'El menú lleva a la dirección del módulo');
    const tituloTras = await pagina.title();
    comprobar(tituloTras.includes('Razones financieras'), 'El título sigue al módulo activo');

    await pagina.click('button[data-module="questions"]');
    await pagina.waitForFunction(() => location.pathname.endsWith('/modulo/8/'), null, { timeout: 5000 });
    comprobar(true, 'El menú cambia de módulo y de dirección');

    // El botón «atrás» del navegador deshace el cambio.
    await pagina.goBack();
    await pagina.waitForFunction(() => location.pathname.endsWith('/modulo/5/'), null, { timeout: 5000 });
    const tituloAtras = await pagina.title();
    comprobar(tituloAtras.includes('Razones financieras'), 'El botón «atrás» vuelve al módulo anterior');

    // Recargar en la dirección de un módulo abre ese módulo.
    await pagina.goto(BASE + '/modulo/8/', { waitUntil: 'networkidle' });
    await pagina.waitForSelector('#app h2');
    const encabezado = await pagina.textContent('#app h2');
    comprobar(!!encabezado && encabezado.includes('Preguntas'), 'Recargar en /modulo/8/ abre ese módulo');

    comprobar(errores.length === 0, 'La navegación entre módulos no deja errores' +
        (errores.length ? ` (${errores[0]})` : ''));

    await contexto.close();
}

async function verificarCaptura(browser) {
    const contexto = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const pagina = await contexto.newPage();
    pagina.setDefaultNavigationTimeout(ESPERA);
    pagina.setDefaultTimeout(ESPERA);

    await pagina.goto(BASE + '/modulo/1/', { waitUntil: 'networkidle' });
    await pagina.waitForSelector('#accounts-body input');

    const campo = pagina.locator('#accounts-body input[data-id="10"][data-side="debe"]');
    await campo.fill('1,500,000.75');
    await pagina.click('#save-capture');
    await pagina.waitForTimeout(300);

    const guardado = await pagina.evaluate(() => {
        const datos = JSON.parse(localStorage.getItem('altamira_data'));
        return datos.accounts.find(a => a.id === 10).debe_2025;
    });
    comprobar(guardado === 1500000.75, 'La captura guarda el importe sin separadores');

    await pagina.reload({ waitUntil: 'networkidle' });
    await pagina.waitForSelector('#accounts-body input');
    const valor = await pagina.locator('#accounts-body input[data-id="10"][data-side="debe"]').inputValue();
    comprobar(valor === '1,500,000.75', 'El importe guardado sobrevive a la recarga, en formato Panamá');

    await contexto.close();
}

async function verificarGraficos(browser) {
    const contexto = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const pagina = await contexto.newPage();
    pagina.setDefaultNavigationTimeout(ESPERA);
    pagina.setDefaultTimeout(ESPERA);

    await pagina.goto(BASE + '/modulo/6/', { waitUntil: 'networkidle' });
    await pagina.waitForSelector('#app h2');
    await pagina.waitForTimeout(600);

    const lienzo = await pagina.evaluate(() => {
        const c = document.querySelector('#app canvas');
        if (!c) return null;
        return {
            pixeles: c.width,
            css: c.clientWidth,
            dpr: window.devicePixelRatio || 1
        };
    });

    if (!lienzo) {
        comprobar(true, 'El módulo 6 no usa lienzo en esta vista');
    } else {
        const esperado = Math.round(lienzo.css * lienzo.dpr);
        comprobar(Math.abs(lienzo.pixeles - esperado) <= 1,
            `El gráfico se dibuja a la resolución de la pantalla (${lienzo.pixeles} px para ${lienzo.css} CSS a ${lienzo.dpr}×)`);
    }

    await contexto.close();
}

async function principal() {
    const navegadores = navegadoresDisponibles();
    if (navegadores.length === 0) {
        console.log('· No hay navegadores de Playwright instalados: se salta la verificación.');
        console.log('  Para activarla:  npx playwright install chromium firefox');
        return;
    }

    console.log(`▸ Verificando ${BASE}\n`);

    for (const { nombre, tipo } of navegadores) {
        console.log(`── ${nombre} ─────────────────────────────────────`);
        let browser;
        try {
            browser = await tipo.launch();
        } catch (e) {
            console.error(`❌ No se pudo abrir ${nombre}: ${String(e.message).split('\n')[0]}`);
            fallos++;
            continue;
        }

        try {
            const modulos = await leerModulos(browser);
            for (const modulo of modulos) {
                await verificarPagina(browser, modulo);
            }
            await verificarNavegacion(browser);
            await verificarCaptura(browser);
            await verificarGraficos(browser);
        } catch (e) {
            console.error(`❌ ${nombre}: ${e.message}`);
            fallos++;
        } finally {
            await browser.close();
        }
        console.log('');
    }

    console.log(`${pruebas - fallos}/${pruebas} comprobaciones correctas.`);
    if (fallos > 0) {
        console.error(`${fallos} comprobaciones fallaron.`);
        process.exit(1);
    }
}

principal().catch((e) => {
    console.error('✗ La verificación no pudo terminar:', e.message);
    process.exit(1);
});
