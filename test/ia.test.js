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

    // ── Módulo 10: el asistente se abre ─────────────────────────────────
    const boton = document.querySelector('[data-module="assistant"]');
    check(!!boton, 'El menú tiene el módulo 10');
    boton.click();

    check(app.textContent.includes('Asistente de IA'),
        'El asistente de IA se renderiza');
    check(!!document.getElementById('ia-proveedor'), 'El panel de conexión está');
    check(!!document.getElementById('ia-mensaje'), 'El redactor de la conversación está');
    check(app.querySelectorAll('.ia-chip').length === 6,
        'Hay seis preguntas sugeridas');

    // El estado inicial explica qué es el módulo, en vez de mostrar un hueco.
    check(app.textContent.includes('Preguntas al caso'),
        'El estado inicial enseña lo que se puede preguntar');

    // ── El motor local responde con las cifras del motor ─────────────────
    const utilidad = window.consultaLocalIA('¿Cuál fue la utilidad neta de 2025?');
    check(utilidad.resumen.includes('208,500.00'),
        'La respuesta trae la utilidad neta calculada por el motor');
    check(!!utilidad.modulo, 'La respuesta indica el módulo donde se comprueba');

    const ventas = window.consultaLocalIA('¿cómo van las ventas?');
    check(ventas.resumen.includes('9,311,000.00'),
        'La respuesta de ventas trae las ventas netas de 2025');

    const razones = window.consultaLocalIA('¿qué razones están fuera de la referencia de industria?');
    check(razones.puntos.length > 0, 'La respuesta de razones lista las razones');
    check(razones.puntos[0].includes('Margen de utilidad'),
        'Las razones se nombran como en el módulo 5');

    const flujo = window.consultaLocalIA('¿por qué cayó la caja?');
    check(flujo.resumen.includes('caja'), 'La respuesta de flujo habla de la caja');

    const descuadre = window.consultaLocalIA('¿el balance cuadra?');
    check(descuadre.resumen.includes('cuadran') || descuadre.resumen.includes('cuadra'),
        'La respuesta de descuadre informa del estado de los controles');

    // ── Detección de la intención ────────────────────────────────────────
    check(window.detectarIntencion('¿qué razones están fuera de la referencia?').principal === 'razones',
        'La pregunta sobre razones se entiende como una consulta de razones');
    check(window.detectarIntencion('¿cómo se financian los activos?').principal === 'estructura',
        'La pregunta sobre financiación se entiende como estructura');
    check(window.detectarIntencion('¿qué pasó con la utilidad neta?').principal === 'utilidad',
        'La pregunta sobre utilidad se entiende como utilidad');

    // ── El contexto que ve el modelo ─────────────────────────────────────
    const contexto = window.contextoIA('resumido');
    check(contexto.empresa.indexOf('Altamira') >= 0, 'El contexto nombra a la empresa');
    check(contexto.cifras.estadoResultados[2025].ventas_netas === 9311000,
        'El contexto lleva las ventas netas de 2025');
    check(contexto.cifras.razones[2025].roe !== null, 'El contexto lleva las razones de 2025');
    check(contexto.cifras.validacion.alertas !== undefined, 'El contexto lleva la validación de la captura');
    check(contexto.cuentas === undefined, 'El contexto resumido no lleva el detalle de las cuentas');

    const completo = window.contextoIA('completo');
    check(Array.isArray(completo.cuentas) && completo.cuentas.length === 50,
        'El contexto completo lleva las 50 cuentas');

    // ── La configuración de la conexión ──────────────────────────────────
    const vacia = window.validarConfigIA({ proveedor: 'openai', modelo: '', endpoint: '', clave: '' });
    check(!vacia.ok && vacia.mensaje.indexOf('modelo') >= 0,
        'Una conexión sin modelo se rechaza diciendo qué falta');

    const sinClave = window.validarConfigIA({
        proveedor: 'anthropic', modelo: 'claude-3-5-sonnet-latest',
        endpoint: 'https://api.anthropic.com/v1/messages', clave: ''
    });
    check(!sinClave.ok && sinClave.mensaje.indexOf('clave') >= 0,
        'Una conexión sin clave se rechaza diciendo qué falta');

    const completa = window.validarConfigIA({
        proveedor: 'openai', modelo: 'gpt-4o-mini',
        endpoint: 'https://api.openai.com/v1/chat/completions', clave: 'sk-prueba'
    });
    check(completa.ok, 'Una configuración completa se acepta');

    // La petición se arma con la forma del proveedor elegido.
    const peticion = window.peticionIA(
        { proveedor: 'openai', modelo: 'gpt-4o-mini', endpoint: '', clave: 'sk-prueba' },
        'sistema', 'pregunta'
    );
    check(peticion.url.indexOf('api.openai.com') >= 0, 'La petición de OpenAI usa su endpoint');
    check(peticion.headers.Authorization === 'Bearer sk-prueba',
        'La petición de OpenAI manda la clave en la cabecera');
    check(peticion.body.messages.length === 2, 'La petición lleva el sistema y la pregunta');

    // ── La conversación ──────────────────────────────────────────────────
    const area = document.getElementById('ia-mensaje');
    area.value = '¿cuál fue la utilidad neta de 2025?';
    document.getElementById('ia-composer').dispatchEvent(
        new window.Event('submit', { cancelable: true, bubbles: true })
    );

    setTimeout(() => {
        const mensajes = document.querySelectorAll('.ia-msj');
        check(mensajes.length >= 2, 'La conversación registra la pregunta y la respuesta');
        const texto = document.getElementById('ia-transcript').textContent;
        check(texto.includes('208,500.00'), 'La respuesta en pantalla trae la utilidad neta');

        console.log('\nPruebas del asistente de IA completadas.');
        process.exit(exitCode);
    }, 300);
}, 1200);
