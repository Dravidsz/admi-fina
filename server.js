const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 8000;
const RAIZ = __dirname;

// No anunciar la tecnología del servidor: no aporta nada y sí informa.
app.disable('x-powered-by');

// ── Controles de caché ─────────────────────────────────────────────────────
// Los archivos del aplicativo cambian seguido; los estáticos pesados pueden
// cachearse un poco. El HTML nunca se cachea: es donde vive el canonical.
app.use('/css', express.static(path.join(RAIZ, 'css'), { maxAge: '1h' }));
app.use('/js', express.static(path.join(RAIZ, 'js'), { maxAge: '1h' }));
app.use('/assets', express.static(path.join(RAIZ, 'assets'), { maxAge: '7d' }));
app.use('/docs', express.static(path.join(RAIZ, 'docs'), { maxAge: '1h' }));

// Servir el resto de lo estático (favicon, manifiesto, robots.txt, etc.).
app.use(express.static(RAIZ, {
    index: false,
    setHeaders(res, ruta) {
        if (ruta.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
        else if (/\.(png|svg|ico|webmanifest|txt|xml)$/.test(ruta)) res.setHeader('Cache-Control', 'public, max-age=1d');
    }
}));

// El navegador pide el icono en la raíz del sitio, sin carpeta.
app.get('/favicon.ico', (req, res) => {
    res.sendFile(path.join(RAIZ, 'assets', 'favicon.ico'));
});

// ── Módulos con dirección propia ──────────────────────────────────────────
// `/modulo/3/` es una página real, no un estado de la misma pantalla: así
// el buscador indexa cada módulo por separado y el enlace se puede compartir.
// El HTML que se sirve en esa ruta lleva `<base href="/">`, para que las
// rutas relativas de los recursos sigan apuntando a la raíz del sitio.

// La forma sin barra final se redirige a la canónica, con barra.
app.get(/^\/modulo\/([1-9]|10)$/, (req, res) => {
    res.redirect(301, `/modulo/${req.params[0]}/`);
});

app.get(/^\/modulo\/([1-9]|10)\/$/, (req, res) => {
    const indice = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
    const conBase = indice.replace('<head>', '<head>\n    <base href="/">');
    res.setHeader('Cache-Control', 'no-cache');
    res.type('html').send(conBase);
});

// ── Salud del backend ─────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', app: 'QBITEC', timestamp: new Date().toISOString() });
});

// ── Proxy para el asistente de IA ─────────────────────────────────────────
// Algunos proveedores (OpenAI, Anthropic, Gemini) no permiten que el
// navegador los llame directamente: bloquean el origen por CORS. Este proxy
// reenvía la petición desde el servidor, que no tiene esa restricción.
//
// Es una ayuda de desarrollo: la clave la envía el navegador y no se guarda
// aquí, pero el proxy no filtra destinos. En un despliegue real, el proxy
// debe vivir junto a la clave, no en el navegador.
app.use('/api', express.json({ limit: '1mb' }));

app.post('/api/proxy', async (req, res) => {
    const { url, method = 'POST', headers = {}, body } = req.body || {};

    if (!url || !/^https?:\/\//i.test(url)) {
        return res.status(400).json({ error: 'La dirección del endpoint no es válida.' });
    }

    try {
        const respuesta = await fetch(url, {
            method: String(method).toUpperCase(),
            headers,
            body: body === undefined ? undefined : JSON.stringify(body)
        });
        const texto = await respuesta.text();
        res.status(respuesta.status);
        res.type(respuesta.headers.get('content-type') || 'application/json').send(texto);
    } catch (error) {
        res.status(502).json({
            error: 'No se pudo completar la solicitud: ' + (error && error.message ? error.message : 'error de red')
        });
    }
});

// ── Página principal ──────────────────────────────────────────────────────
app.get('/', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(RAIZ, 'index.html'));
});

// ── 404 real ──────────────────────────────────────────────────────────────
// Antes, cualquier ruta inexistente devolvía el HTML de la aplicación con
// estado 200: el buscador lo leía como una página válida y la pedía una y
// otra vez. Ahora responde 404 de verdad.
app.use((req, res) => {
    if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'not_found' });
    }
    res.status(404).type('html').send(
        '<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">' +
        '<meta name="viewport" content="width=device-width, initial-scale=1.0">' +
        '<title>Página no encontrada — QBITEC</title>' +
        '<meta name="robots" content="noindex">' +
        '<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">' +
        '<style>body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;' +
        'background:#F1F2F8;color:#2E2E2E;display:grid;place-items:center;min-height:100vh;margin:0}' +
        'div{background:#fff;border:1px solid #E4E7EC;border-radius:14px;padding:40px;max-width:520px;' +
        'box-shadow:0 1px 3px rgba(0,0,0,.06)}h1{color:#1F56AC;margin:0 0 12px;font-size:24px}' +
        'p{margin:0 0 20px;line-height:1.6;color:#6E7480}a{color:#1F56AC}</style></head><body><div>' +
        '<h1>Página no encontrada</h1><p>La dirección que buscas no existe en este sitio.</p>' +
        '<p><a href="/">Volver al aplicativo de análisis financiero</a></p>' +
        '</div></body></html>'
    );
});

app.listen(PORT, () => {
    console.log(`🚀 QBITEC · Aplicativo de análisis financiero en http://localhost:${PORT}`);
});
