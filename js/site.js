/**
 * Metadatos del sitio.
 *
 * Fuente única de verdad para el título, la descripción, las direcciones
 * públicas y los textos de cada módulo. La usan tres consumidores que
 * deben contar siempre lo mismo:
 *
 *   1. El navegador, que actualiza `<title>`, `<meta description>` y
 *      `<link rel="canonical">` al cambiar de módulo.
 *   2. El generador de páginas estáticas (`tools/prerender.js`), que
 *      escribe una URL real por módulo con su propio título y descripción.
 *   3. El `sitemap.xml`, que lista esas mismas URLs.
 *
 * `origen` es la dirección pública del sitio. En ejecución se corrige con
 * el origen desde el que se está sirviendo, para que el mismo despliegue
 * funcione en GitHub Pages, en Netlify o en un servidor propio sin tocar
 * un solo archivo.
 */
const SITE_CONFIG = {
    nombre: 'QBITEC',
    caso: 'Industrias Plásticas Altamira, S.A.',
    titulo: 'Aplicativo de análisis financiero · Administración Financiera',

    /**
     * Título de la portada —la raíz del sitio— y título del primer módulo.
     * La portada presenta el aplicativo entero; por eso lleva el nombre de
     * la marca y el del caso, mientras que cada módulo lleva el suyo.
     */
    tituloPortada: 'QBITEC — Aplicativo de análisis financiero · Industrias Plásticas Altamira, S.A.',

    descripcion: 'QBITEC es el aplicativo web de análisis financiero del caso Industrias Plásticas Altamira, S.A.: balance comparativo, flujo de efectivo, 13 razones, Du Pont y análisis horizontal y vertical.',
    autor: 'Universidad Tecnológica de Panamá · Licenciatura en Gestión y Desarrollo de Software',
    idioma: 'es_PA',
    locale: 'es_PA',

    /** Dirección pública por omisión. El runtime la sustituye por el origen real. */
    origen: 'https://dravidsz.github.io/admi-fina',

    /** Ruta del manual de uso, un documento largo que también se indexa. */
    manual: 'docs/manual/manual.html',

    /**
     * Un módulo por entrada del menú. `ruta` es la dirección pública
     * indexable del módulo; `titulo` y `descripcion` son los textos que
     * Google ve en los resultados.
     *
     * Al añadir un módulo al aplicativo hay que añadirlo también aquí:
     * esta lista es la que el enrutador usa para dar la dirección y la
     * que el generador de páginas estáticas usa para publicar la página.
     * El primer módulo lleva `ruta: ''` porque vive en la raíz del sitio.
     */
    modulos: {
        capture: {
            numero: 1,
            nombre: 'Captura y validación',
            ruta: '',
            titulo: 'Captura y validación de la balanza',
            descripcion: 'Edita los saldos de la balanza 2023-2025 y los parámetros del caso, con avisos de descuadre y un asistente que propone la contrapartida exacta que falta.'
        },
        income: {
            numero: 2,
            nombre: 'Estado de resultados',
            ruta: 'modulo/2/',
            titulo: 'Estado de resultados 2024 y 2025',
            descripcion: 'Estado de resultados de Industrias Plásticas Altamira para 2024 y 2025, con la utilidad por acción y la comparación de la rentabilidad de los dos ejercicios.'
        },
        balance: {
            numero: 3,
            nombre: 'Balance comparativo',
            ruta: 'modulo/3/',
            titulo: 'Balance comparativo 2023, 2024 y 2025',
            descripcion: 'Balance general comparativo de tres ejercicios: activos, pasivos y capital, con la conciliación de las retenidas y el control de cuadre de cada año.'
        },
        cashflow: {
            numero: 4,
            nombre: 'Flujo de efectivo',
            ruta: 'modulo/4/',
            titulo: 'Flujo de efectivo por el método indirecto',
            descripcion: 'Flujo de efectivo de Altamira por el método indirecto: operación, inversión y financiamiento, con el flujo de efectivo libre y el análisis de la caída de caja.'
        },
        ratios: {
            numero: 5,
            nombre: 'Razones y Du Pont',
            ruta: 'modulo/5/',
            titulo: 'Razones financieras y sistema Du Pont',
            descripcion: 'Trece razones financieras de liquidez, rentabilidad, utilización de activos y deuda, con semáforo contra la referencia de industria y la descomposición del ROE en Du Pont.'
        },
        analysis: {
            numero: 6,
            nombre: 'Análisis horizontal y vertical',
            ruta: 'modulo/6/',
            titulo: 'Análisis horizontal y vertical de cuentas',
            descripcion: 'Variaciones absolutas y porcentuales de las 50 cuentas entre 2024 y 2025, con el análisis vertical de cada estado y los gráficos comparativos.'
        },
        indicators: {
            numero: 7,
            nombre: 'Indicadores complementarios',
            ruta: 'modulo/7/',
            titulo: 'Indicadores complementarios del caso Altamira',
            descripcion: 'Escudo fiscal, costo después de ISR, precio/utilidad, ventas por producto, utilidad contra flujo de operación y costo de la política de crédito.'
        },
        questions: {
            numero: 8,
            nombre: 'Preguntas de análisis',
            ruta: 'modulo/8/',
            titulo: 'Preguntas de análisis: las siete consignas del parcial',
            descripcion: 'Respuestas a las siete consignas del parcial de Administración Financiera, redactadas con las cifras que produce el aplicativo y listas para sustentar.'
        },
        dashboard: {
            numero: 9,
            nombre: 'Tablero de gráficos',
            ruta: 'modulo/9/',
            titulo: 'Tablero de gráficos del caso Altamira',
            descripcion: 'Tablero con las cascadas del estado de resultados y del ROE, la estructura del balance de 2023 a 2025, las razones contra la referencia de industria y el flujo de efectivo por actividad.'
        },
        assistant: {
            numero: 10,
            nombre: 'Asistente de IA',
            ruta: 'modulo/10/',
            titulo: 'Asistente de IA conectado al aplicativo',
            descripcion: 'Simulación de la conexión de un modelo de IA con el aplicativo: contexto financiero que se envía, modo local sin conexión y conexión real con OpenAI, Anthropic, Gemini u Ollama.'
        }
    }
};

/**
 * Dirección absoluta de una ruta del sitio.
 * Acepta tanto una ruta de módulo («modulo/3/») como la raíz («»).
 */
function siteUrl(ruta) {
    const base = String(SITE_CONFIG.origen).replace(/\/+$/, '');
    const limpia = String(ruta || '').replace(/^\/+/, '');
    return limpia ? base + '/' + limpia : base + '/';
}

/**
 * Dirección pública del sitio tal como se está sirviendo.
 * En desarrollo (localhost) o en un despliegue distinto del previsto, manda
 * el origen real: el canonical y las etiquetas sociales nunca señalan una
 * dirección que no sea la que el visitante está viendo.
 */
function siteOrigenReal() {
    if (typeof window === 'undefined' || !window.location) return SITE_CONFIG.origen;
    const origen = window.location.origin;
    if (!origen || origen === 'null' || origen.indexOf('file://') === 0) return SITE_CONFIG.origen;
    return origen;
}

// `const` en el ámbito global no crea una propiedad de `window`, y el
// generador de páginas estáticas necesita leer la configuración desde ahí.
window.SITE_CONFIG = SITE_CONFIG;
