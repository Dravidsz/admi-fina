/* =========================================================================
   format.js — Política de representación numérica del aplicativo.
   =========================================================================

   Formato monetario de Panamá (obligatorio en todas las capas):
     · Separador de millares : coma  ( , )
     · Separador decimal    : punto ( . )
     · Decimales monetarios  : dos (2), siempre
     · Moneda                : dólar estadounidense (USD)

   Principio de diseño: los separadores son únicamente visuales. El valor
   persistido (localStorage) y el que circula por el motor siguen siendo
   números sin formato. Este módulo NO muta datos: traduce entre el número
   y su representación textual, y protege las operaciones aritméticas.

   Uso:
     · fmtMoney / fmtNumero / fmtPct / fmtRatio / fmtDays → capa de presentación
     · parseNumero / formatearImporte                    → capa de captura y CSV
     · redondear / divisionSegura / aNumero               → capa de cálculo
   ========================================================================= */

const MONEDA = 'USD';
const LOCALE_MONEDA = 'en-US';          // coma = millares, punto = decimal
const DECIMALES_MONEDA = 2;
const TEXTO_SIN_DATOS = 'N/D';
const TEXTO_SIN_IMPORTE = '—';

/* ── Utilidades numéricas básicas ─────────────────────────────────────── */

/** ¿Es un número finito (ni NaN ni Infinity)? */
function esNumero(valor) {
    return typeof valor === 'number' && Number.isFinite(valor);
}

/**
 * Coerción defensiva de cualquier entrada a número finito.
 * Protege al motor frente a valores que lleguen como texto (por ejemplo,
 * una captura o un CSV mal procesado) y evita la concatenación de cadenas
 * en las sumas de la balanza.
 */
function aNumero(valor, porDefecto = 0) {
    if (esNumero(valor)) return valor;
    if (typeof valor === 'string') {
        const parsed = parseNumero(valor);
        return parsed.valido && esNumero(parsed.valor) ? parsed.valor : porDefecto;
    }
    if (valor === null || valor === undefined) return porDefecto;
    if (typeof valor === 'boolean') return valor ? 1 : 0;
    return porDefecto;
}

/**
 * Redondeo contable (half-up, simétrico) libre del error binario de toFixed.
 * toFixed(2) sobre 2.675 devuelve "2.67"; este redondeo devuelve 2.68.
 */
function redondear(valor, decimales = DECIMALES_MONEDA) {
    if (!esNumero(valor)) return null;
    const factor = Math.pow(10, decimales);
    // 15 dígitos significativos absorben el error de representación binaria.
    const corregido = Number((valor * factor).toPrecision(15));
    const magnitud = Math.round(Math.abs(corregido));
    return (corregido < 0 ? -magnitud : magnitud) / factor;
}

/**
 * División protegida. Devuelve { valor, motivo }.
 * Cuando el divisor es cero o el resultado no es finito, `valor` es null y
 * `motivo` explica por qué: la interfaz muestra «N/D · <motivo>» en vez de
 * Infinity, NaN o un semáforo engañoso.
 */
function divisionSegura(numerador, denominador, motivo) {
    if (!esNumero(numerador)) {
        return { valor: null, motivo: motivo || 'dato no disponible' };
    }
    if (!esNumero(denominador) || denominador === 0) {
        return { valor: null, motivo: motivo || 'divisor en cero' };
    }
    const resultado = numerador / denominador;
    if (!esNumero(resultado)) {
        return { valor: null, motivo: 'resultado no finito' };
    }
    return { valor: resultado, motivo: null };
}

/* ── Formato de salida (presentación) ─────────────────────────────────── */

/** Importe monetario: «1,000.00». Siempre dos decimales. */
function fmtMoney(valor) {
    if (valor === null || valor === undefined) return TEXTO_SIN_IMPORTE;
    if (!esNumero(valor)) return TEXTO_SIN_DATOS;
    const normalizado = valor === 0 ? 0 : valor;   // evita "-0.00"
    return normalizado.toLocaleString(LOCALE_MONEDA, {
        minimumFractionDigits: DECIMALES_MONEDA,
        maximumFractionDigits: DECIMALES_MONEDA
    });
}

/** Importe monetario que puede no ser calculable: «N/D · <motivo>». */
function fmtImporteND(valor, motivo) {
    if (valor === null || valor === undefined) return fmtND(motivo);
    return fmtMoney(valor);
}

/** Cantidades sin decimals (unidades, acciones, días): «1,160,000». */
function fmtNumero(valor, decimales = 0) {
    if (valor === null || valor === undefined) return TEXTO_SIN_IMPORTE;
    if (!esNumero(valor)) return TEXTO_SIN_DATOS;
    const normalizado = valor === 0 ? 0 : valor;
    return normalizado.toLocaleString(LOCALE_MONEDA, {
        minimumFractionDigits: decimales,
        maximumFractionDigits: decimales
    });
}

/** Porcentaje: el valor ya viene en puntos porcentuales (5.34 → «5.34%»). */
function fmtPct(valor, decimales = 2) {
    if (!esNumero(valor)) return TEXTO_SIN_DATOS;
    return redondear(valor, decimales).toLocaleString(LOCALE_MONEDA, {
        minimumFractionDigits: decimales,
        maximumFractionDigits: decimales
    }) + '%';
}

/** Razón o coeficiente: «8.34×». */
function fmtRatio(valor, decimales = 2) {
    if (!esNumero(valor)) return TEXTO_SIN_DATOS;
    return redondear(valor, decimales).toLocaleString(LOCALE_MONEDA, {
        minimumFractionDigits: decimales,
        maximumFractionDigits: decimales
    }) + '×';
}

/** Número de días: «50.07 días». */
function fmtDays(valor, decimales = 2) {
    if (!esNumero(valor)) return TEXTO_SIN_DATOS;
    return redondear(valor, decimales).toLocaleString(LOCALE_MONEDA, {
        minimumFractionDigits: decimales,
        maximumFractionDigits: decimales
    }) + ' días';
}

/** Factor Du Pont de cuatro decimales: «1.2276». */
function fmtFactor(valor, decimales = 4) {
    if (!esNumero(valor)) return TEXTO_SIN_DATOS;
    return redondear(valor, decimales).toLocaleString(LOCALE_MONEDA, {
        minimumFractionDigits: decimales,
        maximumFractionDigits: decimales
    });
}

/** Puntos porcentuales con signo explícito: «+0.42» / «-7.89». */
function fmtPuntos(valor, decimales = 2) {
    if (!esNumero(valor)) return TEXTO_SIN_DATOS;
    const v = redondear(valor * 100, decimales);
    return (v > 0 ? '+' : '') + fmtNumero(v, decimales);
}

/** «N/D» con la causa: «N/D · divisor en cero». */
function fmtND(motivo) {
    return motivo ? `${TEXTO_SIN_DATOS} · ${motivo}` : TEXTO_SIN_DATOS;
}

/* ── Formato de entrada (captura y CSV) ───────────────────────────────── */

/**
 * Prepara un importe para mostrarlo dentro de un campo de captura.
 * null/undefined → cadena vacía (el campo queda en blanco, no en cero).
 */
function formatearImporte(valor) {
    if (valor === null || valor === undefined) return '';
    if (!esNumero(valor)) return '';
    return fmtMoney(valor);
}

/**
 * Interpreta un importe escrito por el usuario o leído de un CSV.
 * Acepta el formato Panamá y las variantes habituales de un archivo
 * reexportado desde Excel:
 *     1234.56 · 1,234.56 · 1.234,56 · $1,234.56 · (1,234.56) · 1 234,56
 * Devuelve { valor, valido, motivo }:
 *     · cadena vacía  → { valor: null, valido: true }  (sin dato)
 *     · texto inválido→ { valor: null, valido: false, motivo: '...' }
 */
function parseNumero(texto) {
    if (typeof texto === 'number') {
        return esNumero(texto)
            ? { valor: texto, valido: true, motivo: null }
            : { valor: null, valido: false, motivo: 'importe no finito' };
    }
    if (texto === null || texto === undefined) {
        return { valor: null, valido: true, motivo: null };
    }

    let s = String(texto).trim();
    if (s === '') return { valor: null, valido: true, motivo: null };

    // Signo contable: (1,234.56) representa un importe negativo.
    let negativo = false;
    if (/^\(.*\)$/.test(s)) {
        negativo = true;
        s = s.slice(1, -1).trim();
    }

    // Símbolos de moneda y espacios de thousands.
    s = s.replace(/US\$?|B\/\.?|\$|€/gi, '').replace(/\s/g, '');

    if (s.startsWith('-')) { negativo = !negativo; s = s.slice(1); }
    else if (s.startsWith('+')) { s = s.slice(1); }

    if (s === '') return { valor: null, valido: false, motivo: 'importe vacío' };

    const posComa = s.lastIndexOf(',');
    const posPunto = s.lastIndexOf('.');

    if (posComa > -1 && posPunto > -1) {
        // Hay ambos: el último separador que aparece es el decimal.
        if (posComa > posPunto) s = s.replace(/\./g, '').replace(',', '.'); // 1.234,56
        else s = s.replace(/,/g, '');                                      // 1,234.56
    } else if (posComa > -1) {
        const partes = s.split(',');
        const decimales = partes[partes.length - 1].length;
        if (decimales === 3 || partes.length > 2) s = s.replace(/,/g, ''); // millares
        else s = s.replace(',', '.');                                     // 1234,56
    } else if (posPunto > -1) {
        const partes = s.split('.');
        const decimales = partes[partes.length - 1].length;
        // Sólo se interpretan como millares las separaciones múltiples.
        if (partes.length > 2 && decimales === 3) s = s.replace(/\./g, '');
    }

    if (!/^\d*\.?\d*$/.test(s) || s === '' || s === '.') {
        return { valor: null, valido: false, motivo: 'importe no numérico' };
    }

    const numero = Number(s);
    if (!esNumero(numero)) {
        return { valor: null, valido: false, motivo: 'importe no numérico' };
    }
    return { valor: negativo ? -numero : numero, valido: true, motivo: null };
}

/* ── Intercambio de datos (CSV) ───────────────────────────────────────── */

/** Escapa un campo para CSV (comillas dobles y separadores). */
function escaparCSV(valor) {
    const s = valor === null || valor === undefined ? '' : String(valor);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

/**
 * Analiza un CSV con separador coma y campos entrecomillados.
 * Devuelve un arreglo de arreglos de cadenas.
 */
function parsearCSV(texto) {
    const filas = [];
    let campo = '';
    let fila = [];
    let enComillas = false;

    for (let i = 0; i < texto.length; i++) {
        const c = texto[i];

        if (enComillas) {
            if (c === '"') {
                if (texto[i + 1] === '"') { campo += '"'; i++; }
                else enComillas = false;
            } else {
                campo += c;
            }
            continue;
        }

        if (c === '"') { enComillas = true; continue; }
        if (c === ',') { fila.push(campo); campo = ''; continue; }
        if (c === '\r') continue;
        if (c === '\n') { fila.push(campo); filas.push(fila); fila = []; campo = ''; continue; }

        campo += c;
    }

    if (campo !== '' || fila.length > 0) {
        fila.push(campo);
        filas.push(fila);
    }

    return filas.filter(f => f.some(c => c.trim() !== ''));
}
