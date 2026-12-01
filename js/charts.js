/**
 * Gráfico de barras vertical.
 *
 * `data` admite valores nulos (una razón no calculable): la barra no se
 * dibuja y la etiqueta muestra «N/D», en vez de romper el módulo con un
 * error de formato. La escala se expande si el dato sale del rango fijado,
 * de modo que ninguna barra queda recortada.
 *
 * Los colores se leen de las variables CSS de `:root` para que el gráfico
 * pertenezca al mismo sistema que el resto de la interfaz: si cambia la
 * paleta, el gráfico cambia con ella y no queda un color suelto por ahí.
 */
function readToken(name, fallback) {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name);
    return value && value.trim() ? value.trim() : fallback;
}

function chartPalette() {
    return {
        brand: readToken('--brand', '#2862C7'),
        ink: readToken('--ink', '#2E2E2E'),
        muted: readToken('--muted', '#6E7480'),
        muted2: readToken('--muted-2', '#9AA0A6'),
        grid: readToken('--border-subtle', '#F1F2F6'),
        danger: readToken('--danger', '#D63A32'),
        font: readToken('--font-sans', 'sans-serif')
    };
}

function createBarChart(containerId, labels, data, options = {}) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';
    const canvas = document.createElement('canvas');
    canvas.width = container.clientWidth || 600;
    canvas.height = 320;
    container.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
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
