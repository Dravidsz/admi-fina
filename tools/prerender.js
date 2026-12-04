#!/usr/bin/env node
/**
 * Generador de las páginas estáticas del sitio.
 *
 * El aplicativo es una aplicación de una sola página: todo su contenido lo
 * produce JavaScript en el navegador. Eso funciona bien para quien usa el
 * aplicativo, pero es un problema para un buscador, porque el HTML que
 * descarga no trae ni una palabra del análisis.
 *
 * Este generador resuelve el problema en la raíz: monta la aplicación en un
 * navegador sin cabeza, deja que cada módulo se renderice con los datos del
 * caso y guarda el resultado como una página real en disco.
 *
 *     dist/index.html           → módulo 1, la captura
 *     dist/modulo/1/index.html  → alias del módulo 1 (canonical a la raíz)
 *     dist/modulo/2/…/8/        → un módulo por página
 *     dist/docs/                → el manual de uso
 *     dist/sitemap.xml          → el mapa del sitio
 *
 * Cada página lleva su propio título, su descripción, su canonical y sus
 * datos estructurados, y conserva el aplicativo: el visitante recibe una
 * página con contenido y, en cuanto JavaScript arranca, la aplicación viva
 * que recalcula todo con los datos que haya capturado.
 *
 * Uso:
 *     node tools/prerender.js [destino]
 *
 * La dirección pública del sitio sale de SITE_ORIGIN; si no está definida,
 * se usa la de GitHub Pages.
 */
const fs = require('fs');
const path = require('path');
const { JSDOM, ResourceLoader, VirtualConsole } = require('jsdom');

const RAIZ = path.join(__dirname, '..');
const DESTINO = path.resolve(process.argv[2] || path.join(RAIZ, 'dist'));
const ORIGEN = (process.env.SITE_ORIGIN || 'https://dravidsz.github.io/admi-fina').replace(/\/+$/, '');

/**
 * Lee los recursos del disco sin levantar un servidor.
 * El navegador sin cabeza pide `js/app.js`; este cargador se lo entrega
 * desde el repositorio, con lo que el generador funciona sin red.
 */
class RecursosDelDisco extends ResourceLoader {
    fetch(url) {
        let ruta;
        try {
            ruta = path.join(RAIZ, decodeURIComponent(new URL(url).pathname));
        } catch (e) {
            return null;
        }
        if (!ruta.startsWith(RAIZ) || !fs.existsSync(ruta) || fs.statSync(ruta).isDirectory()) {
            return null;
        }
        return Promise.resolve(fs.readFileSync(ruta));
    }
}

/** Silencia el ruido de jsdom (el lienzo no existe en un DOM sin painted). */
function consolaVirtual() {
    const consola = new VirtualConsole();
    consola.on('jsdomError', (e) => {
        const mensaje = String((e && e.message) || '');
        // «Not implemented: HTMLCanvasElement.prototype.getContext» es
        // esperado: los gráficos se dibujan en el navegador del visitante.
        if (mensaje.includes('Not implemented')) return;
        console.error('  ! ' + mensaje);
    });
    return consola;
}

/** Sustituye el contenido de una etiqueta por una expresión regular. */
function reemplazar(html, expresion, valor) {
    return html.replace(expresion, valor);
}

/** Reemplaza el `content` de un `<meta>` identificado por su atributo. */
function metaDe(html, atributo, valor, contenido) {
    const expresion = new RegExp(
        '(<meta\\s+' + atributo + '="' + valor + '"\\s+content=")[^"]*(")',
        'i'
    );
    return html.replace(expresion, '$1' + contenido + '$2');
}

/** Sustituye el `href` de un `<link>` identificado por su `rel`. */
function linkDe(html, rel, href) {
    const expresion = new RegExp('(<link\\s+rel="' + rel + '"\\s+href=")[^"]*(")', 'i');
    return html.replace(expresion, '$1' + href + '$2');
}

/** Reemplaza el texto de una etiqueta `<title>`. */
function tituloDe(html, titulo) {
    return html.replace(/<title>[\s\S]*?<\/title>/i, '<title>' + titulo + '</title>');
}

/**
 * Reescribe el bloque de datos estructurados con la dirección y los textos
 * del módulo. Se parte del bloque original —que es la fuente de verdad del
 * esquema— y solo se cambian los campos que dependen de la página.
 */
function jsonLdDe(html, { url, titulo, descripcion, modulo }) {
    const expresion = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/i;
    const coincidencia = html.match(expresion);
    if (!coincidencia) return html;

    let datos;
    try {
        datos = JSON.parse(coincidencia[1]);
    } catch (e) {
        return html;
    }

    datos.url = url;
    datos.name = titulo;
    datos.description = descripcion;

    // Un módulo concreto se anuncia como una página del aplicativo.
    datos.about = {
        '@type': 'Thing',
        'name': modulo,
        'description': descripcion
    };

    const bloque = JSON.stringify(datos, null, 4);
    return html.replace(expresion, '<script type="application/ld+json">\n' + bloque + '\n    </script>');
}

/** Marca como activo el botón del menú del módulo. */
function menuActivo(html, clave) {
    let salida = html.replace(/<button data-module="capture" class="active">/, '<button data-module="capture">');
    const expresion = new RegExp('<button data-module="' + clave + '"( class="active")?>');
    salida = salida.replace(expresion, '<button data-module="' + clave + '" class="active">');
    return salida;
}

/** Inserta el contenido prerenderizado en el contenedor principal. */
function contenidoEn(html, contenido) {
    const expresion = /<main id="app">[\s\S]*?<\/main>/;
    return html.replace(expresion, '<main id="app">\n' + contenido + '\n        </main>');
}

/** Añade el `<base>` que hace que las rutas relativas sigan siendo válidas. */
function baseDe(html, base) {
    if (!base) return html;
    return html.replace('<head>', '<head>\n    <base href="' + base + '">');
}

/** Crea el directorio destino de un archivo, si hace falta. */
function escribir(destino, contenido) {
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(destino, contenido, 'utf8');
}

/** Copia un archivo o una carpeta completa. */
function copiar(origen, destino) {
    if (!fs.existsSync(origen)) return false;
    if (fs.statSync(origen).isDirectory()) {
        fs.mkdirSync(destino, { recursive: true });
        for (const entrada of fs.readdirSync(origen)) {
            copiar(path.join(origen, entrada), path.join(destino, entrada));
        }
        return true;
    }
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.copyFileSync(origen, destino);
    return true;
}

/** Espera a que el aplicativo haya terminado de arrancar. */
function esperarListo(window, document) {
    return new Promise((resolve, reject) => {
        const limite = Date.now() + 20000;
        const revisar = () => {
            if (window.loadModule && document.querySelector('#app h2')) return resolve();
            if (Date.now() > limite) return reject(new Error('El aplicativo no arrancó dentro del plazo.'));
            setTimeout(revisar, 50);
        };
        if (document.readyState === 'complete') setTimeout(revisar, 0);
        else window.addEventListener('load', () => setTimeout(revisar, 50));
    });
}

async function principal() {
    console.log('▸ Generando las páginas estáticas del sitio');
    console.log(`  origen: ${ORIGEN}`);
    console.log(`  destino: ${DESTINO}`);

    const indice = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');

    const dom = new JSDOM(indice, {
        runScripts: 'dangerously',
        resources: new RecursosDelDisco(),
        virtualConsole: consolaVirtual(),
        url: 'http://localhost:8000/'
    });

    const { window } = dom;
    const { document } = window;
    window.TextEncoder = TextEncoder;

    await esperarListo(window, document);

    const configuracion = window.SITE_CONFIG;
    if (!configuracion) throw new Error('No se encontró SITE_CONFIG: revisa que js/site.js se cargue.');

    const claves = Object.keys(configuracion.modulos);
    const paginas = [];
    const fallidos = [];

    for (const clave of claves) {
        const meta = configuracion.modulos[clave];

        // Se renderiza el módulo y se guarda lo que quedó en pantalla.
        try {
            window.loadModule(clave);
        } catch (e) {
            // Un módulo que no se dibuja no debe tumbar el sitio entero:
            // se avisa y se sigue con los demás.
            console.error(`  ! El módulo ${meta.numero} (${clave}) no se pudo renderizar: ${e.message}`);
            fallidos.push(clave);
            continue;
        }
        const contenido = document.getElementById('app').innerHTML;

        const url = meta.numero === 1 ? ORIGEN + '/' : ORIGEN + '/' + meta.ruta;
        // El primer módulo es la portada: su título es el del aplicativo
        // entero, no el de una sección más.
        const titulo = meta.numero === 1
            ? (configuracion.tituloPortada || configuracion.nombre)
            : meta.titulo + ' · ' + configuracion.nombre;
        const descripcion = meta.numero === 1
            ? (configuracion.descripcion || meta.descripcion)
            : meta.descripcion;

        let pagina = indice;
        pagina = tituloDe(pagina, titulo);
        pagina = metaDe(pagina, 'name', 'description', descripcion);
        pagina = linkDe(pagina, 'canonical', url);
        pagina = metaDe(pagina, 'property', 'og:title', titulo);
        pagina = metaDe(pagina, 'property', 'og:description', descripcion);
        pagina = metaDe(pagina, 'property', 'og:url', url);
        pagina = metaDe(pagina, 'name', 'twitter:title', titulo);
        pagina = metaDe(pagina, 'name', 'twitter:description', descripcion);
        pagina = metaDe(pagina, 'name', 'twitter:url', url);
        pagina = jsonLdDe(pagina, { url, titulo, descripcion, modulo: meta.nombre });
        pagina = menuActivo(pagina, clave);
        pagina = contenidoEn(pagina, contenido);

        paginas.push({ clave, meta, url, pagina, esRaiz: meta.numero === 1 });
    }

    // ── Raíz del sitio: el módulo 1 ───────────────────────────────────────
    const raiz = paginas.find(p => p.esRaiz);
    escribir(path.join(DESTINO, 'index.html'), raiz.pagina);

    // ── Un directorio por módulo ──────────────────────────────────────────
    for (const pagina of paginas) {
        if (pagina.esRaiz) continue;
        const conBase = baseDe(pagina.pagina, '../../');
        escribir(path.join(DESTINO, pagina.meta.ruta, 'index.html'), conBase);
    }

    // El módulo 1 también existe en `/modulo/1/`, pero su canonical apunta
    // a la raíz: es la misma página, no una segunda.
    const alias = baseDe(raiz.pagina, '../../');
    escribir(path.join(DESTINO, 'modulo', '1', 'index.html'), alias);

    // ── Recursos ──────────────────────────────────────────────────────────
    copiar(path.join(RAIZ, 'css'), path.join(DESTINO, 'css'));
    copiar(path.join(RAIZ, 'js'), path.join(DESTINO, 'js'));
    copiar(path.join(RAIZ, 'assets'), path.join(DESTINO, 'assets'));
    copiar(path.join(RAIZ, 'docs'), path.join(DESTINO, 'docs'));
    copiar(path.join(RAIZ, 'manifest.webmanifest'), path.join(DESTINO, 'manifest.webmanifest'));

    // El navegador pide el icono en la raíz del sitio, sin carpeta. Sin
    // este archivo, la pestaña del navegador muestra un icono roto.
    copiar(path.join(RAIZ, 'assets', 'favicon.ico'), path.join(DESTINO, 'favicon.ico'));

    // El manual lleva su propia ficha de indexación.
    const manual = path.join(DESTINO, 'docs', 'manual', 'manual.html');
    if (fs.existsSync(manual)) {
        let contenido = fs.readFileSync(manual, 'utf8');
        const urlManual = ORIGEN + '/docs/manual/manual.html';
        contenido = contenido.replace('<meta charset="UTF-8">',
            '<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
            '<meta name="description" content="Manual de uso del aplicativo de análisis financiero de Industrias ' +
            'Plásticas Altamira, S.A.: los ocho módulos, las convenciones de captura, la referencia de cálculos y ' +
            'la resolución de problemas.">\n' +
            '<meta name="robots" content="index, follow">\n' +
            `<link rel="canonical" href="${urlManual}">\n` +
            '<meta property="og:type" content="article">\n' +
            '<meta property="og:title" content="Manual de uso — Aplicativo de análisis financiero Altamira">\n' +
            '<meta property="og:url" content="' + urlManual + '">\n' +
            '<link rel="icon" href="../../assets/favicon.svg" type="image/svg+xml">'
        );
        escribir(manual, contenido);
    }

    // ── robots.txt y sitemap.xml ──────────────────────────────────────────
    const robots = fs.readFileSync(path.join(RAIZ, 'robots.txt'), 'utf8')
        .replace(/^Sitemap:.*$/m, `Sitemap: ${ORIGEN}/sitemap.xml`);
    escribir(path.join(DESTINO, 'robots.txt'), robots);

    const hoy = new Date().toISOString().slice(0, 10);
    const urls = [
        { loc: ORIGEN + '/', prioridad: '1.0', freq: 'semanal' },
        ...paginas.filter(p => !p.esRaiz).map(p => ({
            loc: ORIGEN + '/' + p.meta.ruta,
            prioridad: '0.8',
            freq: 'mensual'
        })),
        { loc: ORIGEN + '/docs/manual/manual.html', prioridad: '0.6', freq: 'mensual' }
    ];

    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `    <url>
        <loc>${u.loc}</loc>
        <lastmod>${hoy}</lastmod>
        <changefreq>${u.freq}</changefreq>
        <priority>${u.prioridad}</priority>
    </url>`).join('\n')}
</urlset>
`;
    escribir(path.join(DESTINO, 'sitemap.xml'), sitemap);

    // ── 404 para GitHub Pages ─────────────────────────────────────────────
    escribir(path.join(DESTINO, '404.html'), pagina404(ORIGEN));

    window.close();

    console.log('✓ Páginas generadas:');
    for (const u of urls) console.log(`  ${u.loc}`);
    console.log(`✓ sitemap.xml con ${urls.length} direcciones`);
}

/**
 * Página de error 404.
 * GitHub Pages la sirve cuando una dirección no existe; declara `noindex`
 * para que el buscador no laIndexe y ofrece el camino de vuelta.
 */
function pagina404(origen) {
    return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Página no encontrada — Industrias Plásticas Altamira, S.A.</title>
<meta name="robots" content="noindex, follow">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/css/styles.css">
</head>
<body style="display:grid;place-items:center;min-height:100vh;margin:0;background:var(--bg, #fff)">
    <div style="text-align:center;padding:40px">
        <h1 style="color:var(--brand-strong,#1F56AC);margin:0 0 12px">Página no encontrada</h1>
        <p style="color:var(--muted,#6E7480);margin:0 0 24px">La dirección que buscas no existe en este sitio.</p>
        <a href="/" style="color:var(--brand-strong,#1F56AC)">Volver al aplicativo de análisis financiero</a>
    </div>
</body>
</html>
`;
}

principal().catch((e) => {
    console.error('✗ No se pudieron generar las páginas estáticas:', e.message);
    if (process.env.DETALLE) console.error(e.stack);
    process.exit(1);
});
