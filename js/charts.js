/* ============================================================================
   charts.js — Gráficos de lienzo (Canvas API)
   ----------------------------------------------------------------------------
   Hay cinco tipos, todos dibujados a mano sobre un `<canvas>`:

      · barras verticales   · líneas (varias series)
      · barras agrupadas    · anillo (composición)
      · cascada (puente)

   Reglas que comparten:

      1. Los datos admiten nulos: un valor no calculable no rompe el módulo;
         se dibuja un hueco y se rotula «N/D».
      2. La escala se expande si el dato sale del rango fijado, de modo que
         ninguna barra ni etiqueta queda recortada.
      3. Los colores se leen de las variables CSS de `:root`. Si cambia la
         paleta, los gráficos cambian con ella: no queda un color suelto.
      4. El lienzo se dibuja a la resolución real de la pantalla (HiDPI) y se
         redibuja al cambiar el ancho de la ventana.
   ========================================================================== */

/* ── 1 · Tokens de color ─────────────────────────────────────────────────── */

function readToken(name, fallback) {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name);
    return value && value.trim() ? value.trim() : fallback;
}

/**
 * Paleta del gráfico.
 *
 * `series` son los colores de las series: son los mismos tonos que usa el
 * semáforo de categorías, para que el aplicativo no tenga dos paletas.
 */
function chartPalette() {
    return {
        brand: readToken('--brand', '#2862C7'),
        ink: readToken('--ink', '#2E2E2E'),
        muted: readToken('--muted', '#6E7480'),
        muted2: readToken('--muted-2', '#9AA0A6'),
        grid: readToken('--border-subtle', '#F1F2F6'),
        line: readToken('--border', '#E4E7EC'),
        danger: readToken('--danger', '#D63A32'),
        success: readToken('--success', '#1E8E4A'),
        warning: readToken('--warning', '#C9820B'),
        font: readToken('--font-sans', 'sans-serif'),
        series: [
            readToken('--viz-1', '#2862C7'),
            readToken('--viz-2', '#1E8E4A'),
            readToken('--viz-3', '#C9820B'),
            readToken('--viz-4', '#7A5AF0'),
            readToken('--viz-5', '#55606E')
        ]
    };
}

/** Color de la serie número `i` (ciclo de la paleta). */
function colorSerie(i, paleta) {
    const c = paleta || chartPalette();
    return c.series[i % c.series.length];
}

/* ── 2 · Utilidades de lienzo ────────────────────────────────────────────── */

/**
 * Crea el lienzo dentro de un contenedor y lo dimensiona en píxeles físicos.
 * En un monitor HiDPI un lienzo de un píxel por píxel CSS se ve borroso: se
 * dibuja a la resolución real y se escala el contexto.
 */
function crearLienzo(container, alto) {
    const canvas = document.createElement('canvas');
    const lienzo = { canvas, ctx: null, width: 0, height: 0, alto: alto || 320 };
    return ajustarLienzo(lienzo, container, alto);
}

/**
 * Ajusta el lienzo al ancho actual de su contenedor.
 *
 * Se llama en cada dibujo, y no sólo al crear: cuando cambia el ancho de la
 * ventana el lienzo debe volver a medirse, o la imagen queda estirada.
 */
function ajustarLienzo(lienzo, container, alto) {
    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    const width = container.clientWidth || 600;
    const height = alto || lienzo.alto || 320;

    lienzo.canvas.width = Math.round(width * dpr);
    lienzo.canvas.height = Math.round(height * dpr);
    lienzo.canvas.style.width = width + 'px';
    lienzo.canvas.style.height = height + 'px';

    const ctx = lienzo.canvas.getContext('2d');
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    lienzo.ctx = ctx;
    lienzo.width = width;
    lienzo.height = height;
    lienzo.alto = height;
    return lienzo;
}

/**
 * Rango de la escala vertical.
 * Los nulos no participan: un dato ausente no estira la escala.
 */
function rangoEscala(valores, opciones) {
    const definidos = valores.filter(v => esNumero(v));
    let min = opciones && opciones.minY !== undefined ? opciones.minY : Math.min(0, ...definidos);
    let max = opciones && opciones.maxY !== undefined ? opciones.maxY : Math.max(0, ...definidos);
    if (definidos.length > 0) {
        min = Math.min(min, ...definidos);
        max = Math.max(max, ...definidos);
    }
    if (min === max) { min -= 1; max += 1; }
    return { min, max, rango: max - min };
}

/** Importe abreviado para el eje: «9.3M», «437K», «1.20MM». */
function formatoDinero(valor) {
    if (!esNumero(valor)) return TEXTO_SIN_DATOS;
    const abs = Math.abs(valor);
    if (abs >= 1e9) return (valor / 1e9).toFixed(2) + 'MM';
    if (abs >= 1e6) return (valor / 1e6).toFixed(1) + 'M';
    if (abs >= 1e3) return (valor / 1e3).toFixed(0) + 'K';
    return valor.toFixed(0);
}

/**
 * Texto de un valor según el formato del gráfico.
 * `formato`: 'dinero' (por omisión), 'pct', 'ratio', 'dias', 'numero'.
 */
function valorEnLienzo(valor, formato, decimales) {
    if (!esNumero(valor)) return TEXTO_SIN_DATOS;
    const d = decimales === undefined ? 2 : decimales;
    switch (formato) {
        case 'pct':
            return redondear(valor, d).toFixed(d) + '%';
        case 'puntos':
            return redondear(valor, d).toFixed(d) + ' p.p.';
        case 'ratio':
            return redondear(valor, d).toFixed(d) + '×';
        case 'dias':
            return redondear(valor, d).toFixed(d) + ' d';
        case 'numero':
            return valor.toLocaleString(LOCALE_MONEDA, {
                minimumFractionDigits: d, maximumFractionDigits: d
            });
        default:
            return formatoDinero(valor);
    }
}

/** Texto completo de un valor, para el tooltip: «9,311,000.50». */
function valorCompleto(valor, formato) {
    if (!esNumero(valor)) return TEXTO_SIN_DATOS;
    switch (formato) {
        case 'pct': return fmtPct(valor);
        case 'puntos': return fmtPuntos(valor / 100);
        case 'ratio': return fmtRatio(valor);
        case 'dias': return fmtDays(valor);
        case 'numero': return fmtNumero(valor, 2);
        default: return fmtMoney(valor);
    }
}

/* ── 3 · Capa de información al pasar el puntero ────────────────────────── */

/**
 * Crea la capa de información que aparece sobre el lienzo.
 * Es un elemento con `pointer-events: none`: nunca intercepta el puntero.
 */
function crearCapaInfo(container) {
    const capa = document.createElement('div');
    capa.className = 'chart-tooltip';
    capa.hidden = true;
    container.appendChild(capa);
    return capa;
}

/** Pinta el contenido de la capa de información. */
function pintarCapaInfo(capa, titulo, filas) {
    capa.textContent = '';

    const encabezado = document.createElement('span');
    encabezado.className = 'chart-tooltip__titulo';
    encabezado.textContent = titulo;
    capa.appendChild(encabezado);

    filas.forEach(fila => {
        const linea = document.createElement('span');
        linea.className = 'chart-tooltip__fila';

        const punto = document.createElement('i');
        punto.style.background = fila.color;

        const nombre = document.createElement('span');
        nombre.className = 'chart-tooltip__nombre';
        nombre.textContent = fila.nombre;

        const valor = document.createElement('b');
        valor.textContent = fila.valor;

        linea.appendChild(punto);
        linea.appendChild(nombre);
        linea.appendChild(valor);
        capa.appendChild(linea);
    });
}

/** Coloca la capa de información junto al puntero, sin salirse del gráfico. */
function moverCapaInfo(capa, container, x, y) {
    capa.hidden = false;
    const ancho = capa.offsetWidth || 160;
    const alto = capa.offsetHeight || 60;

    let left = x + 16;
    if (left + ancho > container.clientWidth) left = x - ancho - 16;
    if (left < 0) left = 0;

    let top = y - alto - 14;
    if (top < 0) top = y + 20;

    capa.style.left = left + 'px';
    capa.style.top = top + 'px';
}

/** Oculta la capa de información. */
function ocultarCapaInfo(capa) {
    capa.hidden = true;
}

/**
 * Registra el puntero sobre un lienzo: llama a `alMover` con la posición
 * relativa al contenedor y a `alSalir` cuando el puntero abandona el área.
 */
function seguirPuntero(canvas, container, capa, alMover, alSalir) {
    function coordenada(evento) {
        const caja = container.getBoundingClientRect();
        return { x: evento.clientX - caja.left, y: evento.clientY - caja.top };
    }

    canvas.addEventListener('mousemove', evento => {
        const { x, y } = coordenada(evento);
        alMover(x, y);
    });
    canvas.addEventListener('mouseleave', () => {
        ocultarCapaInfo(capa);
        if (alSalir) alSalir();
    });
}

/* ── 4 · Leyenda ─────────────────────────────────────────────────────────── */

/**
 * Dibuja la leyenda en el ángulo superior derecho del lienzo.
 * `series` es una lista de { nombre, color }.
 */
function dibujarLeyenda(ctx, series, x, y, c) {
    if (!series || series.length === 0) return;
    ctx.textAlign = 'left';
    ctx.font = `11px ${c.font}`;

    // El ancho de cada entrada se mide antes de dibujar: si no, la leyenda
    // se sale del lienzo cuando hay más de dos series.
    const anchos = series.map(s => ctx.measureText(s.nombre).width + 26);
    const total = anchos.reduce((suma, ancho) => suma + ancho, 0);

    let cursor = x - total;
    series.forEach((s, i) => {
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(cursor + 5, y - 4, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = c.muted;
        ctx.textAlign = 'left';
        ctx.fillText(s.nombre, cursor + 14, y);
        cursor += anchos[i];
    });
}

/**
 * Parte un texto en líneas que caben en un ancho dado.
 * Si el texto no cabe en `maxLineas`, la última termina en «…».
 */
function envolverTexto(ctx, texto, maxAncho, maxLineas) {
    const palabras = String(texto).split(/\s+/).filter(Boolean);
    const lineas = [];
    let actual = '';

    palabras.forEach(palabra => {
        const tentativa = actual ? actual + ' ' + palabra : palabra;
        if (actual && ctx.measureText(tentativa).width > maxAncho) {
            lineas.push(actual);
            actual = palabra;
        } else {
            actual = tentativa;
        }
    });
    if (actual) lineas.push(actual);

    if (lineas.length > maxLineas) {
        const recorte = lineas.slice(0, maxLineas);
        recorte[maxLineas - 1] = recorte[maxLineas - 1] + '…';
        return recorte;
    }
    return lineas;
}

/** Descripción del gráfico para lectores de pantalla. */
function describirLienzo(canvas, texto) {
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', texto);
}

/* ── 5 · Gráfico de barras vertical ──────────────────────────────────────── */

/**
 * Gráfico de barras vertical.
 *
 * `data` admite valores nulos (una razón no calculable): la barra no se
 * dibuja y la etiqueta muestra «N/D», en vez de romper el módulo con un
 * error de formato. La escala se expande si el dato sale del rango fijado,
 * de modo que ninguna barra queda recortada.
 */
function createBarChart(containerId, labels, data, options = {}) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';
    const canvas = document.createElement('canvas');
    container.appendChild(canvas);
    const grafico = { container, canvas, labels, data, options };
    registrarGrafico(containerId, () => dibujarBarChart(grafico));
    dibujarBarChart(grafico);
}

function dibujarBarChart(g) {
    const { container, canvas, labels, data, options } = g;

    // El lienzo se dibuja a la resolución real de la pantalla: en un monitor
    // HiDPI (todo iPhone, MacBook Retina, Android) un lienzo de 1 píxel por
    // píxel CSS se ve borroso, y el mismo gráfico se ve nítido en un
    // escritorio. Se dibuja en píxeles físicos y se escala el contexto.
    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    const width = container.clientWidth || 600;
    const height = 320;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const padding = { top: 40, right: 20, bottom: 60, left: 60 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    const c = chartPalette();

    // Valores utilizables: los nulos no participan del cálculo de la escala.
    const valores = data.map(v => esNumero(v) ? v : null);
    const definidos = valores.filter(v => v !== null);

    let minVal = options.minY !== undefined ? options.minY : Math.min(0, ...definidos);
    let maxVal = options.maxY !== undefined ? options.maxY : Math.max(0, ...definidos);
    if (definidos.length > 0) {
        minVal = Math.min(minVal, ...definidos);
        maxVal = Math.max(maxVal, ...definidos);
    }
    if (minVal === maxVal) { minVal -= 1; maxVal += 1; }
    const range = maxVal - minVal;

    function scaleY(value) {
        return padding.top + chartHeight - ((value - minVal) / range) * chartHeight;
    }

    // Clear
    ctx.clearRect(0, 0, width, height);

    // Axis
    ctx.strokeStyle = c.muted;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padding.left, padding.top);
    ctx.lineTo(padding.left, height - padding.bottom);
    ctx.lineTo(width - padding.right, height - padding.bottom);
    ctx.stroke();

    // Zero line
    const zeroY = scaleY(0);
    ctx.strokeStyle = c.muted2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padding.left, zeroY);
    ctx.lineTo(width - padding.right, zeroY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Grid lines
    ctx.strokeStyle = c.grid;
    ctx.lineWidth = 0.5;
    const steps = 5;
    for (let i = 0; i <= steps; i++) {
        const val = minVal + (range * i / steps);
        const y = scaleY(val);
        ctx.beginPath();
        ctx.moveTo(padding.left, y);
        ctx.lineTo(width - padding.right, y);
        ctx.stroke();

        ctx.fillStyle = c.muted;
        ctx.font = `11px ${c.font}`;
        ctx.textAlign = 'right';
        ctx.fillText(val.toFixed(options.yDecimals !== undefined ? options.yDecimals : 0), padding.left - 8, y + 4);
    }

    // Bars
    const barWidth = chartWidth / (data.length * 1.8);
    const gap = chartWidth / (data.length * 2.8);

    valores.forEach((value, i) => {
        const x = padding.left + gap + i * (barWidth + gap);

        if (value === null) {
            // Sin dato: se rotula «N/D» y no se dibuja barra.
            ctx.fillStyle = c.muted2;
            ctx.font = `11px ${c.font}`;
            ctx.textAlign = 'center';
            ctx.fillText('N/D', x + barWidth / 2, zeroY - 6);
        } else {
            const y = scaleY(value);
            const h = zeroY - y;

            ctx.fillStyle = value >= 0 ? c.brand : c.danger;
            ctx.fillRect(x, h >= 0 ? y : zeroY, barWidth, Math.abs(h));

            // Value label
            ctx.fillStyle = c.ink;
            ctx.font = `bold 11px ${c.font}`;
            ctx.textAlign = 'center';
            const labelY = h >= 0 ? y - 6 : zeroY + Math.abs(h) + 14;
            let labelText = value.toFixed(options.valueDecimals !== undefined ? options.valueDecimals : 1);
            if (options.suffix) labelText += options.suffix;
            ctx.fillText(labelText, x + barWidth / 2, labelY);
        }

        // X label
        ctx.save();
        ctx.translate(x + barWidth / 2, height - padding.bottom + 15);
        ctx.rotate(Math.PI / 6);
        ctx.textAlign = 'left';
        ctx.font = `11px ${c.font}`;
        ctx.fillText(labels[i], 0, 0);
        ctx.restore();
    });

    // Title
    if (options.title) {
        ctx.fillStyle = c.brand;
        ctx.font = `bold 14px ${c.font}`;
        ctx.textAlign = 'center';
        ctx.fillText(options.title, width / 2, 20);
    }

    // Y axis label
    if (options.yLabel) {
        ctx.save();
        ctx.translate(15, height / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = 'center';
        ctx.fillStyle = c.muted;
        ctx.font = `12px ${c.font}`;
        ctx.fillText(options.yLabel, 0, 0);
        ctx.restore();
    }
}

/* ── 6 · Gráfico de líneas ───────────────────────────────────────────────── */

/**
 * Gráfico de líneas con varias series.
 *
 * `series` es una lista de { nombre, valores, color? }; cada valor puede ser
 * nulo, y un hueco corta la línea: un dato ausente no se dibuja como cero.
 *
 * @param {string} containerId  Id del contenedor.
 * @param {string[]} labels     Categorías del eje horizontal (los años).
 * @param {Array} series        Series a dibujar.
 * @param {object} [options]    { formato, yLabel, alto, area, minY, maxY }
 */
function createLineChart(containerId, labels, series, options = {}) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';

    const lienzo = crearLienzo(container, options.alto || 320);
    container.appendChild(lienzo.canvas);
    const capa = crearCapaInfo(container);

    const estado = { container, lienzo, labels, series, options, capa };
    registrarGrafico(containerId, () => dibujarLineChart(estado));
    dibujarLineChart(estado);

    seguirPuntero(lienzo.canvas, container, capa, (x, y) => {
        const indice = indiceLinea(estado, x);
        if (indice === null) { ocultarCapaInfo(capa); return; }
        const filas = estado.series
            .map((s, i) => ({ nombre: s.nombre, color: s.color || colorSerie(i, statePaleta()), valor: s.valores[indice] }))
            .filter(f => esNumero(f.valor))
            .map(f => ({ nombre: f.nombre, color: f.color, valor: valorCompleto(f.valor, estado.options.formato) }));
        if (filas.length === 0) { ocultarCapaInfo(capa); return; }
        pintarCapaInfo(capa, estado.labels[indice], filas);
        const px = xLinea(estado, indice);
        moverCapaInfo(capa, container, px, y);
    });
}

/** Paleta memorizada del gráfico de líneas (la lectura de tokens es cara). */
function statePaleta() {
    if (!statePaleta._cache) statePaleta._cache = chartPalette();
    return statePaleta._cache;
}

function dibujarLineChart(g) {
    const { container, labels, series, options } = g;
    const lienzo = ajustarLienzo(g.lienzo, container, options.alto || 320);
    const { canvas, ctx, width, height } = lienzo;
    if (!ctx) return;

    const c = chartPalette();
    const padding = { top: 46, right: 24, bottom: 42, left: 66 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    ctx.clearRect(0, 0, width, height);

    const todos = [];
    series.forEach(s => s.valores.forEach(v => { if (esNumero(v)) todos.push(v); }));
    const { min, max, rango } = rangoEscala(todos, options);

    const scaleY = valor => padding.top + chartHeight - ((valor - min) / rango) * chartHeight;
    const scaleX = indice => labels.length === 1
        ? padding.left + chartWidth / 2
        : padding.left + (indice * chartWidth / (labels.length - 1));

    g.escalaX = scaleX;
    g.escalaY = scaleY;
    g.pasoX = labels.length === 1 ? chartWidth : chartWidth / (labels.length - 1);

    // Rejilla y eje vertical
    ctx.lineWidth = 0.5;
    const pasos = 5;
    for (let i = 0; i <= pasos; i++) {
        const valor = min + (rango * i / pasos);
        const y = scaleY(valor);
        ctx.strokeStyle = c.grid;
        ctx.beginPath();
        ctx.moveTo(padding.left, y);
        ctx.lineTo(width - padding.right, y);
        ctx.stroke();

        ctx.fillStyle = c.muted;
        ctx.font = `11px ${c.font}`;
        ctx.textAlign = 'right';
        ctx.fillText(valorEnLienzo(valor, options.formato, options.yDecimals), padding.left - 8, y + 4);
    }

    // Línea del cero
    if (min < 0 && max > 0) {
        ctx.strokeStyle = c.muted2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(padding.left, scaleY(0));
        ctx.lineTo(width - padding.right, scaleY(0));
        ctx.stroke();
        ctx.setLineDash([]);
    }

    // Eje horizontal
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padding.left, height - padding.bottom);
    ctx.lineTo(width - padding.right, height - padding.bottom);
    ctx.stroke();

    // Etiquetas del eje horizontal
    ctx.fillStyle = c.muted;
    ctx.font = `11px ${c.font}`;
    ctx.textAlign = 'center';
    labels.forEach((etiqueta, i) => {
        ctx.fillText(etiqueta, scaleX(i), height - padding.bottom + 18);
    });

    // Series
    series.forEach((serie, indice) => {
        const color = serie.color || colorSerie(indice, c);

        // Relleno tenue bajo la línea (sólo si se pide).
        if (options.area) {
            let abierto = false;
            ctx.beginPath();
            serie.valores.forEach((valor, i) => {
                if (!esNumero(valor)) return;
                if (!abierto) { ctx.moveTo(scaleX(i), scaleY(0)); abierto = true; }
                ctx.lineTo(scaleX(i), scaleY(valor));
            });
            if (abierto) {
                const ultimo = serie.valores.map((v, i) => ({ v, i })).filter(o => esNumero(o.v)).pop();
                if (ultimo) {
                    ctx.lineTo(scaleX(ultimo.i), scaleY(0));
                    ctx.closePath();
                    ctx.fillStyle = color + '1A';
                    ctx.fill();
                }
            }
        }

        // Trazo: un hueco (valor nulo) corta la línea.
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.25;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        let trazando = false;
        serie.valores.forEach((valor, i) => {
            if (!esNumero(valor)) { trazando = false; return; }
            const x = scaleX(i);
            const y = scaleY(valor);
            if (!trazando) { ctx.moveTo(x, y); trazando = true; }
            else ctx.lineTo(x, y);
        });
        ctx.stroke();

        // Puntos
        serie.valores.forEach((valor, i) => {
            if (!esNumero(valor)) return;
            const x = scaleX(i);
            const y = scaleY(valor);
            ctx.beginPath();
            ctx.arc(x, y, 3.6, 0, Math.PI * 2);
            ctx.fillStyle = '#FFFFFF';
            ctx.fill();
            ctx.strokeStyle = color;
            ctx.lineWidth = 2;
            ctx.stroke();
        });
    });

    // Leyenda
    dibujarLeyenda(ctx, series.map((s, i) => ({ nombre: s.nombre, color: s.color || colorSerie(i, c) })),
        width - padding.right, 24, c);

    // Título del eje vertical
    if (options.yLabel) {
        ctx.save();
        ctx.translate(16, padding.top + chartHeight / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = 'center';
        ctx.fillStyle = c.muted;
        ctx.font = `12px ${c.font}`;
        ctx.fillText(options.yLabel, 0, 0);
        ctx.restore();
    }

    describirLienzo(canvas, options.descripcion || (options.titulo || 'Gráfico de líneas'));
}

/** Índice de la categoría más cercana al puntero. */
function indiceLinea(g, x) {
    const labels = g.labels;
    if (!labels.length || !g.escalaX) return null;
    const paso = g.pasoX || 1;
    const x0 = g.escalaX(0);
    const indice = Math.round((x - x0) / paso);
    if (indice < 0 || indice >= labels.length) return null;
    return indice;
}

/** Coordenada horizontal de una categoría. */
function xLinea(g, indice) {
    return g.escalaX ? g.escalaX(indice) : 0;
}

/* ── 7 · Gráfico de barras agrupadas ─────────────────────────────────────── */

/**
 * Barras agrupadas: varias series sobre las mismas categorías.
 * Se usa para comparar un año contra otro y contra la referencia.
 *
 * @param {string} containerId  Id del contenedor.
 * @param {string[]} labels     Categorías (una por grupo de barras).
 * @param {Array} series        [{ nombre, valores, color? }]
 * @param {object} [options]    { formato, yLabel, alto, maxY, minY }
 */
function createGroupedBarChart(containerId, labels, series, options = {}) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';

    const lienzo = crearLienzo(container, options.alto || 320);
    container.appendChild(lienzo.canvas);
    const capa = crearCapaInfo(container);

    const estado = { container, lienzo, labels, series, options, capa };
    registrarGrafico(containerId, () => dibujarGroupedBarChart(estado));
    dibujarGroupedBarChart(estado);

    seguirPuntero(lienzo.canvas, container, capa, (x, y) => {
        const indice = indiceGrupo(estado, x);
        if (indice === null) { ocultarCapaInfo(capa); return; }
        const filas = series
            .map((s, i) => ({ nombre: s.nombre, color: s.color || colorSerie(i), valor: s.valores[indice] }))
            .filter(f => esNumero(f.valor))
            .map(f => ({ nombre: f.nombre, color: f.color, valor: valorCompleto(f.valor, options.formato) }));
        if (filas.length === 0) { ocultarCapaInfo(capa); return; }
        pintarCapaInfo(capa, labels[indice], filas);
        moverCapaInfo(capa, container, x, y);
    });
}

function dibujarGroupedBarChart(g) {
    const { container, labels, series, options } = g;
    const lienzo = ajustarLienzo(g.lienzo, container, options.alto || 320);
    const { canvas, ctx, width, height } = lienzo;
    if (!ctx) return;

    const c = chartPalette();
    const padding = { top: 46, right: 24, bottom: 62, left: 66 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;
    g.padding = padding;

    ctx.clearRect(0, 0, width, height);

    const todos = [];
    series.forEach(s => s.valores.forEach(v => { if (esNumero(v)) todos.push(v); }));
    const { min, max, rango } = rangoEscala(todos, options);

    const scaleY = valor => padding.top + chartHeight - ((valor - min) / rango) * chartHeight;

    // Rejilla
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= 5; i++) {
        const valor = min + (rango * i / 5);
        const y = scaleY(valor);
        ctx.strokeStyle = c.grid;
        ctx.beginPath();
        ctx.moveTo(padding.left, y);
        ctx.lineTo(width - padding.right, y);
        ctx.stroke();

        ctx.fillStyle = c.muted;
        ctx.font = `11px ${c.font}`;
        ctx.textAlign = 'right';
        ctx.fillText(valorEnLienzo(valor, options.formato, options.yDecimals), padding.left - 8, y + 4);
    }

    const ceroY = scaleY(0);

    // Barras
    const anchoGrupo = chartWidth / labels.length;
    const barrasPorGrupo = series.length;
    const anchoBarra = Math.max(6, (anchoGrupo * 0.72) / barrasPorGrupo);

    labels.forEach((etiqueta, i) => {
        const centro = padding.left + anchoGrupo * i + anchoGrupo / 2;
        const inicio = centro - (anchoBarra * barrasPorGrupo) / 2;

        series.forEach((serie, j) => {
            const valor = serie.valores[i];
            const x = inicio + j * anchoBarra;
            if (!esNumero(valor)) {
                ctx.fillStyle = c.muted2;
                ctx.font = `11px ${c.font}`;
                ctx.textAlign = 'center';
                ctx.fillText('N/D', x + anchoBarra / 2, ceroY - 6);
                return;
            }
            const y = scaleY(valor);
            const alto = Math.abs(ceroY - y);
            ctx.fillStyle = serie.color || colorSerie(j, c);
            ctx.fillRect(x, valor >= 0 ? y : ceroY, Math.max(2, anchoBarra - 3), alto);
        });

        // Etiqueta del grupo
        ctx.fillStyle = c.muted;
        ctx.font = `11px ${c.font}`;
        ctx.textAlign = 'center';
        ctx.fillText(etiqueta, centro, height - padding.bottom + 16);
    });

    // Línea del cero
    ctx.strokeStyle = c.muted2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padding.left, ceroY);
    ctx.lineTo(width - padding.right, ceroY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Leyenda
    dibujarLeyenda(ctx, series.map((s, j) => ({ nombre: s.nombre, color: s.color || colorSerie(j, c) })),
        width - padding.right, 24, c);

    if (options.yLabel) {
        ctx.save();
        ctx.translate(16, padding.top + chartHeight / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = 'center';
        ctx.fillStyle = c.muted;
        ctx.font = `12px ${c.font}`;
        ctx.fillText(options.yLabel, 0, 0);
        ctx.restore();
    }

    describirLienzo(canvas, options.descripcion || 'Gráfico de barras agrupadas');
}

/** Índice del grupo de barras más cercano al puntero. */
function indiceGrupo(g, x) {
    const { lienzo, labels } = g;
    const padding = g.padding || { left: 66, right: 24 };
    const chartWidth = lienzo.width - padding.left - padding.right;
    const anchoGrupo = chartWidth / labels.length;
    const indice = Math.floor((x - padding.left) / anchoGrupo);
    if (indice < 0 || indice >= labels.length) return null;
    return indice;
}

/* ── 8 · Gráfico de anillo ───────────────────────────────────────────────── */

/**
 * Anillo de composición: qué parte del total representa cada elemento.
 *
 * El leyenda se escribe en HTML al lado del lienzo —es más legible que
 * dibujarla— y el total va en el centro.
 *
 * @param {string} containerId  Id del contenedor.
 * @param {Array} items         [{ etiqueta, valor, color? }]
 * @param {object} [options]    { total, formato, alto }
 */
function createDonutChart(containerId, items, options = {}) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';

    // El anillo vive en un marco de tamaño fijo y el leyenda al lado: el
    // texto se lee mejor en HTML que dibujado sobre el lienzo.
    const marco = document.createElement('div');
    marco.className = 'donut-chart__grafico';
    container.appendChild(marco);

    const lienzo = crearLienzo(marco, options.alto || 240);
    marco.appendChild(lienzo.canvas);

    const leyenda = document.createElement('ul');
    leyenda.className = 'donut-legend';
    container.appendChild(leyenda);

    const total = esNumero(options.total)
        ? options.total
        : items.reduce((suma, item) => suma + (esNumero(item.valor) ? item.valor : 0), 0);

    items.forEach((item, i) => {
        const li = document.createElement('li');
        const color = item.color || colorSerie(i);

        const punto = document.createElement('i');
        punto.style.background = color;

        const nombre = document.createElement('span');
        nombre.className = 'donut-legend__nombre';
        nombre.textContent = item.etiqueta;

        const valor = document.createElement('b');
        valor.textContent = valorCompleto(item.valor, options.formato);

        const parte = document.createElement('span');
        parte.className = 'donut-legend__parte';
        parte.textContent = total !== 0 && esNumero(item.valor)
            ? fmtPct((item.valor / total) * 100)
            : TEXTO_SIN_DATOS;

        li.appendChild(punto);
        li.appendChild(nombre);
        li.appendChild(valor);
        li.appendChild(parte);
        leyenda.appendChild(li);
    });

    const estado = { container, lienzo, items, options, total };
    registrarGrafico(containerId, () => dibujarDonutChart(estado));
    dibujarDonutChart(estado);
}

function dibujarDonutChart(g) {
    const { container, items, options, total } = g;
    const marco = container.querySelector('.donut-chart__grafico');
    const lienzo = ajustarLienzo(g.lienzo, marco || container, options.alto || 240);
    const { canvas, ctx, width, height } = lienzo;
    if (!ctx) return;

    const c = chartPalette();
    ctx.clearRect(0, 0, width, height);

    const radio = Math.min(width, height) / 2 - 12;
    const centroX = width / 2;
    const centroY = height / 2;
    const grosor = Math.max(18, radio * 0.34);
    const radioExterno = radio;
    const radioInterno = radio - grosor;

    if (!esNumero(total) || total === 0) {
        ctx.strokeStyle = c.grid;
        ctx.lineWidth = grosor;
        ctx.beginPath();
        ctx.arc(centroX, centroY, (radioExterno + radioInterno) / 2, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = c.muted;
        ctx.font = `12px ${c.font}`;
        ctx.textAlign = 'center';
        ctx.fillText('Sin datos', centroX, centroY + 4);
        return;
    }

    let angulo = -Math.PI / 2;
    items.forEach((item, i) => {
        const valor = esNumero(item.valor) ? item.valor : 0;
        if (valor <= 0) return;
        const barrido = (valor / total) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(centroX, centroY, (radioExterno + radioInterno) / 2, angulo, angulo + barrido);
        ctx.strokeStyle = item.color || colorSerie(i, c);
        ctx.lineWidth = grosor;
        ctx.stroke();
        angulo += barrido;
    });

    // Total en el centro
    ctx.fillStyle = c.ink;
    ctx.font = `bold 15px ${c.font}`;
    ctx.textAlign = 'center';
    ctx.fillText(valorEnLienzo(total, options.formato, options.yDecimals), centroX, centroY + 2);
    ctx.fillStyle = c.muted;
    ctx.font = `11px ${c.font}`;
    ctx.fillText(options.centroEtiqueta || 'Total', centroX, centroY + 18);

    describirLienzo(canvas, options.descripcion || 'Gráfico de anillo');
}

/* ── 9 · Cascada ─────────────────────────────────────────────────────────── */

/**
 * Cascada: cómo se llega de un total a otro paso a paso.
 * Se usa para el estado de resultados (ventas → utilidad neta) y para la
 * conciliación de caja.
 *
 * @param {string} containerId  Id del contenedor.
 * @param {Array} pasos         [{ etiqueta, valor, tipo }]
 *                              `tipo`: 'total' | 'aumento' | 'disminucion'
 * @param {object} [options]    { formato, yLabel, alto }
 */
function createWaterfallChart(containerId, pasos, options = {}) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';

    const lienzo = crearLienzo(container, options.alto || 340);
    container.appendChild(lienzo.canvas);
    const capa = crearCapaInfo(container);

    const estado = { container, lienzo, pasos, options, capa };
    registrarGrafico(containerId, () => dibujarWaterfallChart(estado));
    dibujarWaterfallChart(estado);

    seguirPuntero(lienzo.canvas, container, capa, (x, y) => {
        const indice = indicePaso(estado, x);
        if (indice === null) { ocultarCapaInfo(capa); return; }
        const paso = estado.pasos[indice];
        pintarCapaInfo(capa, paso.etiqueta, [{
            nombre: estado.pasos[indice].tipo === 'total' ? 'Valor' : 'Variación',
            color: colorSerie(0),
            valor: valorCompleto(paso.valor, estado.options.formato)
        }]);
        moverCapaInfo(capa, container, x, y);
    });
}

/** Geometría de la cascada: posición y altura de cada barra. */
function geometriaCascada(pasos) {
    const geometria = [];
    let acumulado = 0;

    pasos.forEach(paso => {
        const valor = esNumero(paso.valor) ? paso.valor : 0;
        if (paso.tipo === 'total') {
            geometria.push({ desde: 0, hasta: valor });
            acumulado = valor;
        } else {
            const desde = acumulado;
            acumulado += valor;
            geometria.push({ desde, hasta: acumulado });
        }
    });
    return geometria;
}

function dibujarWaterfallChart(g) {
    const { container, pasos, options } = g;
    const lienzo = ajustarLienzo(g.lienzo, container, options.alto || 340);
    const { canvas, ctx, width, height } = lienzo;
    if (!ctx) return;

    const c = chartPalette();
    const padding = { top: 34, right: 20, bottom: 76, left: 84 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;
    g.padding = padding;

    ctx.clearRect(0, 0, width, height);

    const geometria = geometriaCascada(pasos);
    const todos = [];
    geometria.forEach(g2 => { todos.push(g2.desde, g2.hasta); });

    const { min, max, rango } = rangoEscala(todos, options);
    const scaleY = valor => padding.top + chartHeight - ((valor - min) / rango) * chartHeight;

    // Rejilla
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= 5; i++) {
        const valor = min + (rango * i / 5);
        const y = scaleY(valor);
        ctx.strokeStyle = c.grid;
        ctx.beginPath();
        ctx.moveTo(padding.left, y);
        ctx.lineTo(width - padding.right, y);
        ctx.stroke();

        ctx.fillStyle = c.muted;
        ctx.font = `11px ${c.font}`;
        ctx.textAlign = 'right';
        ctx.fillText(valorEnLienzo(valor, options.formato, options.yDecimals), padding.left - 8, y + 4);
    }

    const anchoPaso = chartWidth / pasos.length;
    const anchoBarra = Math.max(14, anchoPaso * 0.58);

    pasos.forEach((paso, i) => {
        const { desde, hasta } = geometria[i];
        const centro = padding.left + anchoPaso * i + anchoPaso / 2;
        const x = centro - anchoBarra / 2;

        const yA = scaleY(Math.max(desde, hasta));
        const yB = scaleY(Math.min(desde, hasta));
        const alto = Math.max(2, yB - yA);

        let color;
        if (paso.tipo === 'total') color = c.brand;
        else if (paso.tipo === 'disminucion' || (esNumero(paso.valor) && paso.valor < 0)) color = c.danger;
        else color = c.success;

        ctx.fillStyle = color;
        ctx.fillRect(x, yA, anchoBarra, alto);

        // Conector con el paso anterior
        if (i > 0) {
            const anterior = geometria[i - 1];
            const y = scaleY(anterior.hasta);
            ctx.strokeStyle = c.muted2;
            ctx.setLineDash([3, 3]);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(padding.left + anchoPaso * (i - 1) + anchoPaso / 2 + anchoBarra / 2, y);
            ctx.lineTo(x, y);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        // Importe sobre la barra
        const etiquetaValor = valorEnLienzo(paso.valor, options.formato, options.valueDecimals);
        ctx.fillStyle = c.ink;
        ctx.font = `bold 11px ${c.font}`;
        ctx.textAlign = 'center';
        ctx.fillText(etiquetaValor, centro, yA - 7);

        // Etiqueta del paso: en dos líneas cuando hay muchos pasos, para que
        // no se pisen unas con otras ni se salgan del lienzo.
        ctx.fillStyle = c.muted;
        ctx.font = `11px ${c.font}`;
        ctx.textAlign = 'center';
        const lineas = envolverTexto(ctx, paso.etiqueta, Math.max(40, anchoPaso - 6), 2);
        lineas.forEach((linea, k) => {
            ctx.fillText(linea, centro, height - padding.bottom + 14 + k * 12);
        });
    });

    // Eje vertical
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padding.left, padding.top);
    ctx.lineTo(padding.left, height - padding.bottom);
    ctx.stroke();

    if (options.yLabel) {
        ctx.save();
        ctx.translate(14, padding.top + chartHeight / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = 'center';
        ctx.fillStyle = c.muted;
        ctx.font = `12px ${c.font}`;
        ctx.fillText(options.yLabel, 0, 0);
        ctx.restore();
    }

    describirLienzo(canvas, options.descripcion || 'Gráfico de cascada');
}

/** Índice del paso de la cascada más cercano al puntero. */
function indicePaso(g, x) {
    const { lienzo, pasos } = g;
    const padding = g.padding || { left: 84, right: 20 };
    const chartWidth = lienzo.width - padding.left - padding.right;
    const anchoPaso = chartWidth / pasos.length;
    const indice = Math.floor((x - padding.left) / anchoPaso);
    if (indice < 0 || indice >= pasos.length) return null;
    return indice;
}

/* ── 10 · Registro y redibujo ────────────────────────────────────────────── */

/**
 * Gráficos vivos, para poder redibujarlos cuando cambia el ancho de la
 * ventana: el lienzo se dimensiona en píxeles físicos y no se estira solo.
 */
const graficos = new Map();

/** Registra un gráfico y la forma de redibujarlo. */
function registrarGrafico(id, dibujar) {
    graficos.set(id, { dibujar });
}

/**
 * Al cambiar el ancho de la ventana el lienzo deja de coincidir con su
 * contenedor: se redibuja al nuevo tamaño en lugar de estirar la imagen.
 * El manejador espera a que el ancho se estabilice, porque durante un
 * arrastre de ventana el redibujo se dispararía decenas de veces.
 */
let temporizadorRedibujo = null;
window.addEventListener('resize', () => {
    if (temporizadorRedibujo) clearTimeout(temporizadorRedibujo);
    temporizadorRedibujo = setTimeout(() => {
        temporizadorRedibujo = null;
        graficos.forEach(g => g.dibujar());
    }, 150);
});
