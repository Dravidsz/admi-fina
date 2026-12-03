/* ============================================================================
   excel.js — Exportación a Excel (.xlsx)
   ----------------------------------------------------------------------------
   Escribe un libro real de Excel sin dependencias externas: arma el paquete
   Open XML (un ZIP con las partes XML que Excel espera) y lo descarga.

   · Los importes se escriben como NÚMEROS, no como texto: la hoja de cálculo
     puede sumar, comparar y graficar. El formato Panamá de la interfaz es
     visual; el dato del libro es el número sin separadores.
   · Cada módulo del aplicativo tiene sus hojas (js/hojas.js). La guía de las
     razones y las respuestas del parcial se redactan con las cifras del
     momento, igual que en pantalla: si el profesor edita una cuenta, el
     libro sale con los valores nuevos.
   · El archivo puede bajarse por módulo o completo: `descargarXLSX()` arma
     el libro y lo entrega al navegador.

   Estructura del paquete generado:

     [Content_Types].xml
     _rels/.rels
     xl/workbook.xml
     xl/_rels/workbook.xml.rels
     xl/styles.xml
     xl/worksheets/sheet1.xml … sheetN.xml
   ========================================================================== */

/* ── Escritura de ZIP ───────────────────────────────────────────────────── */

/**
 * Tabla CRC-32 (polinomio 0xEDB88320) que usa el formato ZIP. Se calcula
 * una sola vez y se reutiliza para todas las partes del paquete.
 */
function tablaCRC32() {
    if (!tablaCRC32._tabla) {
        const tabla = new Uint32Array(256);
        for (let i = 0; i < 256; i++) {
            let c = i;
            for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
            tabla[i] = c >>> 0;
        }
        tablaCRC32._tabla = tabla;
    }
    return tablaCRC32._tabla;
}

/** CRC-32 de un bloque de bytes. */
function crc32(bytes) {
    const tabla = tablaCRC32();
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ tabla[(crc ^ bytes[i]) & 0xFF];
    return (crc ^ 0xFFFFFFFF) >>> 0;
}

/** Concatena bloques de bytes en uno solo. */
function unirBytes(bloques) {
    const total = bloques.reduce((suma, b) => suma + b.length, 0);
    const salida = new Uint8Array(total);
    let pos = 0;
    bloques.forEach(b => { salida.set(b, pos); pos += b.length; });
    return salida;
}

/** Escribe un entero de 16 bits en little-endian. */
function bytes16(valor) {
    return new Uint8Array([valor & 0xFF, (valor >>> 8) & 0xFF]);
}

/** Escribe un entero de 32 bits en little-endian. */
function bytes32(valor) {
    return new Uint8Array([
        valor & 0xFF, (valor >>> 8) & 0xFF, (valor >>> 16) & 0xFF, (valor >>> 24) & 0xFF
    ]);
}

/**
 * Arma un archivo ZIP con las partes dadas, sin compresión (método «store»).
 *
 * @param {Array<{nombre: string, datos: Uint8Array}>} partes
 * @returns {Uint8Array} Contenido completo del archivo.
 */
function construirZIP(partes) {
    const codificador = new TextEncoder();
    const locales = [];      // cabeceras locales
    const centrales = [];    // entradas del directorio central
    let desplazamiento = 0;

    partes.forEach(parte => {
        const nombre = codificador.encode(parte.nombre);
        const datos = parte.datos;
        const crc = crc32(datos);

        // Cabecera local: 30 bytes + nombre.
        locales.push(unirBytes([
            bytes32(0x04034b50),      // firma
            bytes16(20),              // versión necesaria
            bytes16(0x0800),          // nombre en UTF-8
            bytes16(0),               // método: sin compresión
            bytes16(0), bytes16(0),   // fecha y hora
            bytes32(crc),
            bytes32(datos.length),    // tamaño comprimido
            bytes32(datos.length),    // tamaño original
            bytes16(nombre.length),
            bytes16(0)                // sin campo extra
        ]));
        locales.push(nombre);
        locales.push(datos);

        // Entrada del directorio central: 46 bytes + nombre.
        centrales.push(unirBytes([
            bytes32(0x02014b50),      // firma
            bytes16(20),              // versión de creación
            bytes16(20),              // versión necesaria
            bytes16(0x0800),          // nombre en UTF-8
            bytes16(0),               // método
            bytes16(0), bytes16(0),   // fecha y hora
            bytes32(crc),
            bytes32(datos.length),
            bytes32(datos.length),
            bytes16(nombre.length),
            bytes16(0),               // extra
            bytes16(0),               // comentario
            bytes16(0),               // número de disco
            bytes16(0),               // atributos internos
            bytes32(0),               // atributos externos
            bytes32(desplazamiento)    // inicio del bloque local
        ]));
        centrales.push(nombre);

        desplazamiento += 30 + nombre.length + datos.length;
    });

    const directorio = unirBytes(centrales);
    const fin = unirBytes([
        bytes32(0x06054b50),      // firma
        bytes16(0), bytes16(0),   // disco y directorio central
        bytes16(partes.length), bytes16(partes.length),
        bytes32(directorio.length),
        bytes32(desplazamiento),
        bytes16(0)                // sin comentario
    ]);

    return unirBytes([...locales, directorio, fin]);
}

/* ── XML ────────────────────────────────────────────────────────────────── */

/** Escapa el texto para escribirlo dentro de una etiqueta XML. */
function escaparXML(texto) {
    return String(texto)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

/** Referencia de celda en notación A1: columna 0 → «A», 26 → «AA». */
function refCelda(fila, columna) {
    let letras = '';
    let n = columna;
    do {
        letras = String.fromCharCode(65 + (n % 26)) + letras;
        n = Math.floor(n / 26) - 1;
    } while (n >= 0);
    return letras + fila;
}

/* ── Estilos ────────────────────────────────────────────────────────────── */

/**
 * Catálogo de estilos de celda. El índice es el que llevan las celdas.
 * Los formatos numéricos llevan `numFmtId` propio: el de la interfaz es
 * Panamá (coma de millares), pero Excel aplica el del sistema.
 */
const ESTILOS_XLSX = [
    /*  0 */ { numFmt: 0, font: 0, fill: 0, border: 0 },
    /*  1 */ { numFmt: 0, font: 2, fill: 0, border: 0, align: { horizontal: 'left', vertical: 'center' } },
    /*  2 */ { numFmt: 0, font: 4, fill: 2, border: 1, align: { horizontal: 'center', vertical: 'center', wrapText: 1 } },
    /*  3 */ { numFmt: 0, font: 0, fill: 0, border: 1, align: { vertical: 'top' } },
    /*  4 */ { numFmt: 164, font: 0, fill: 0, border: 1 },
    /*  5 */ { numFmt: 165, font: 0, fill: 0, border: 1 },
    /*  6 */ { numFmt: 164, font: 1, fill: 0, border: 1 },
    /*  7 */ { numFmt: 165, font: 1, fill: 0, border: 1 },
    /*  8 */ { numFmt: 0, font: 1, fill: 3, border: 1, align: { vertical: 'center' } },
    /*  9 */ { numFmt: 166, font: 0, fill: 0, border: 1 },
    /* 10 */ { numFmt: 166, font: 1, fill: 0, border: 1 },
    /* 11 */ { numFmt: 167, font: 0, fill: 0, border: 1 },
    /* 12 */ { numFmt: 167, font: 1, fill: 0, border: 1 },
    /* 13 */ { numFmt: 0, font: 0, fill: 0, border: 1, align: { vertical: 'top', wrapText: 1 } },
    /* 14 */ { numFmt: 169, font: 0, fill: 0, border: 1 },
    /* 15 */ { numFmt: 168, font: 0, fill: 0, border: 1 },
    /* 16 */ { numFmt: 0, font: 3, fill: 0, border: 0, align: { vertical: 'top', wrapText: 1 } },
    /* 17 */ { numFmt: 0, font: 1, fill: 0, border: 1, align: { vertical: 'top' } },
    /* 18 */ { numFmt: 0, font: 0, fill: 0, border: 1, align: { horizontal: 'center', vertical: 'top' } },
    /* 19 */ { numFmt: 169, font: 1, fill: 0, border: 1 },
    /* 20 */ { numFmt: 168, font: 1, fill: 0, border: 1 }
];

/** Parte `xl/styles.xml`: formatos numéricos, fuentes, rellenos y bordes. */
function parteEstilos() {
    const numFmts = [
        '<numFmt numFmtId="164" formatCode="#,##0.00"/>',
        '<numFmt numFmtId="165" formatCode="0.00%"/>',
        '<numFmt numFmtId="166" formatCode="0.0000"/>',
        '<numFmt numFmtId="167" formatCode="#,##0"/>',
        '<numFmt numFmtId="168" formatCode="0.00&quot;×&quot;"/>',
        '<numFmt numFmtId="169" formatCode="0.00&quot; d&#237;as&quot;"/>'
    ].join('');

    const fuentes = [
        '<font><sz val="11"/><color rgb="FF2E2E2E"/><name val="Calibri"/></font>',
        '<font><b/><sz val="11"/><color rgb="FF2E2E2E"/><name val="Calibri"/></font>',
        '<font><b/><sz val="14"/><color rgb="FF1F56AC"/><name val="Calibri"/></font>',
        '<font><i/><sz val="10"/><color rgb="FF6E7480"/><name val="Calibri"/></font>',
        '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>'
    ].join('');

    // Los dos primeros rellenos son obligatorios: «none» y «gray125».
    const rellenos = [
        '<fill><patternFill patternType="none"/></fill>',
        '<fill><patternFill patternType="gray125"/></fill>',
        '<fill><patternFill patternType="solid"><fgColor rgb="FF2862C7"/><bgColor indexed="64"/></patternFill></fill>',
        '<fill><patternFill patternType="solid"><fgColor rgb="FFE3ECFC"/><bgColor indexed="64"/></patternFill></fill>'
    ].join('');

    const bordes = [
        '<border><left/><right/><top/><bottom/><diagonal/></border>',
        '<border><left style="thin"><color rgb="FFE4E7EC"/></left><right style="thin"><color rgb="FFE4E7EC"/></right>' +
        '<top style="thin"><color rgb="FFE4E7EC"/></top><bottom style="thin"><color rgb="FFE4E7EC"/></bottom><diagonal/></border>'
    ].join('');

    const formatos = ESTILOS_XLSX.map(e => {
        const atributos = [
            `numFmtId="${e.numFmt}"`,
            `fontId="${e.font}"`,
            `fillId="${e.fill}"`,
            `borderId="${e.border}"`,
            'xfId="0"',
            'applyNumberFormat="1"',
            'applyFont="1"',
            'applyFill="1"',
            'applyBorder="1"'
        ];
        if (e.align) atributos.push('applyAlignment="1"');
        // La alineación es un ELEMENTO hijo del <xf>, nunca un atributo:
        // dentro de la etiqueta de apertura el archivo no sería XML válido.
        const alineacion = e.align
            ? `<alignment ${Object.entries(e.align).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`
            : '';
        return alineacion
            ? `<xf ${atributos.join(' ')}>${alineacion}</xf>`
            : `<xf ${atributos.join(' ')}/>`;
    }).join('');

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="6">${numFmts}</numFmts>
<fonts count="5">${fuentes}</fonts>
<fills count="4">${rellenos}</fills>
<borders count="2">${bordes}</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${ESTILOS_XLSX.length}">${formatos}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
}

/* ── Celdas ─────────────────────────────────────────────────────────────── */

/** Celda de texto. */
function celdaTexto(valor, estilo = 3) {
    return { t: 's', v: valor === null || valor === undefined ? '' : String(valor), s: estilo };
}

/** Celda numérica. Un valor no numérico se muestra como «N/D». */
function celdaNum(valor, estilo = 4) {
    if (!esNumero(valor)) return celdaTexto(TEXTO_SIN_DATOS, 3);
    return { t: 'n', v: valor, s: estilo };
}

/**
 * Celda de porcentaje. El valor es una fracción (0.0224) y Excel muestra
 * «2.24%»: el libro queda con formato nativo, no con el signo de porcentaje
 * pegado al texto.
 */
function celdaPct(valor, estilo = 5) {
    if (!esNumero(valor)) return celdaTexto(TEXTO_SIN_DATOS, 3);
    return { t: 'n', v: valor, s: estilo };
}

/** Celda de puntos porcentuales: el valor ya viene en puntos (5.34). */
function celdaPuntos(valor, estilo = 4) {
    if (!esNumero(valor)) return celdaTexto(TEXTO_SIN_DATOS, 3);
    return { t: 'n', v: valor, s: estilo };
}

/** Celda de entero. */
function celdaEntero(valor, estilo = 11) {
    if (!esNumero(valor)) return celdaTexto(TEXTO_SIN_DATOS, 3);
    return { t: 'n', v: Math.round(valor), s: estilo };
}

/* ── Hojas ──────────────────────────────────────────────────────────────── */

/**
 * Fila de la hoja. `h` fija la altura (en puntos) cuando el texto largo
 * debe verse completo; `alt` marca la fila como de altura automática.
 */
function filaHoja(celdas, opciones = {}) {
    return { celdas, h: opciones.h || null };
}

/** Fila de encabezados de tabla. */
function filaEncabezada(etiquetas) {
    return filaHoja(etiquetas.map(t => celdaTexto(t, 2)));
}

/** Fila de título de bloque: el rótulo se repite en todas las columnas. */
function filaSeccion(texto, ancho) {
    const celdas = [celdaTexto(texto, 8)];
    for (let i = 1; i < ancho; i++) celdas.push(celdaTexto('', 8));
    return filaHoja(celdas);
}

/** Fila de nota al pie: texto en gris, sin bordes. */
function filaNota(texto, ancho) {
    const celdas = [celdaTexto(texto, 16)];
    for (let i = 1; i < ancho; i++) celdas.push(celdaTexto('', 16));
    return filaHoja(celdas);
}

/** Fila de título del libro dentro de la hoja. */
function filaTitulo(texto) {
    return filaHoja([celdaTexto(texto, 1)], { h: 22 });
}

/**
 * Convierte una hoja en su parte XML.
 *
 * @param {object} hoja  { nombre, anchos, filas }
 */
function parteHoja(hoja) {
    const anchos = hoja.anchos || [];
    const cols = anchos.length
        ? `<cols>${anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`
        : '';

    const cuerpo = hoja.filas.map((f, i) => {
        const numFila = i + 1;
        const celdas = f.celdas.map((c, j) => {
            const ref = refCelda(numFila, j);
            if (!c || c.t === 'vacia') return `<c r="${ref}" s="${c ? (c.s || 0) : 0}"/>`;
            if (c.t === 'n') return `<c r="${ref}" s="${c.s || 0}"><v>${c.v}</v></c>`;
            return `<c r="${ref}" s="${c.s || 0}" t="inlineStr"><is><t xml:space="preserve">${escaparXML(c.v)}</t></is></c>`;
        }).join('');
        const alto = f.h ? ` ht="${f.h}" customHeight="1"` : '';
        return `<row r="${numFila}"${alto}>${celdas}</row>`;
    }).join('');

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
${cols}<sheetData>${cuerpo}</sheetData>
</worksheet>`;
}

/**
 * Arma el libro completo (.xlsx).
 *
 * @param {Array<{nombre: string, anchos: number[], filas: Array}>} hojas
 * @returns {Uint8Array} Contenido del archivo .xlsx.
 */
function construirXLSX(hojas) {
    const codificador = new TextEncoder();
    const nombresUnicos = nombresHojaUnicos(hojas);
    const nombres = hojas.map((h, i) => ({
        nombre: nombresUnicos[i],
        parte: `worksheets/sheet${i + 1}.xml`
    }));

    const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
${nombres.map(n => `<Override PartName="/xl/${n.parte}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

    const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

    const workbook = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets>
${nombres.map((n, i) => `<sheet name="${escaparXML(n.nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}
</sheets>
</workbook>`;

    const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${nombres.map((n, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="${n.parte}"/>`).join('')}
<Relationship Id="rId${nombres.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

    const partes = [
        { nombre: '[Content_Types].xml', datos: codificador.encode(contentTypes) },
        { nombre: '_rels/.rels', datos: codificador.encode(rels) },
        { nombre: 'xl/workbook.xml', datos: codificador.encode(workbook) },
        { nombre: 'xl/_rels/workbook.xml.rels', datos: codificador.encode(workbookRels) },
        { nombre: 'xl/styles.xml', datos: codificador.encode(parteEstilos()) },
        ...hojas.map((hoja, i) => ({
            nombre: `xl/${nombres[i].parte}`,
            datos: codificador.encode(parteHoja(hoja))
        }))
    ];

    return construirZIP(partes);
}

/**
 * Ajusta un nombre de hoja a las reglas de Excel: máximo 31 caracteres y
 * sin los caracteres que Excel no admite (`: \ / ? * [ ]`).
 */
function sanitizarNombreHoja(nombre, indice) {
    const limpio = String(nombre)
        .replace(/[:\\/?*[\]]/g, '-')
        .trim() || `Hoja ${indice + 1}`;
    return limpio.length > 31 ? limpio.slice(0, 31) : limpio;
}

/**
 * Excel no admite dos hojas con el mismo nombre. Cuando dos módulos (o dos
 * preguntas) producen un nombre repetido, al segundo se le añade un número.
 */
function nombresHojaUnicos(hojas) {
    const usados = new Map();
    return hojas.map((h, i) => {
        let nombre = sanitizarNombreHoja(h.nombre, i);
        const repeticiones = usados.get(nombre) || 0;
        usados.set(nombre, repeticiones + 1);
        if (repeticiones === 0) return nombre;
        const sufijo = ` (${repeticiones + 1})`;
        const base = nombre.slice(0, 31 - sufijo.length);
        return base + sufijo;
    });
}

/* ── Descarga en el navegador ───────────────────────────────────────────── */

/**
 * Descarga un libro de Excel. El archivo es un .xlsx real: un ZIP con las
 * partes XML que Excel espera. Devuelve el tamaño del archivo en bytes.
 *
 * @param {Array} hojas        Hojas del libro.
 * @param {string} nombre      Nombre del archivo (.xlsx).
 * @returns {number} Tamaño del archivo generado.
 */
function descargarXLSX(hojas, nombre) {
    const bytes = construirXLSX(hojas);
    const blob = new Blob([bytes], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    enlace.style.display = 'none';
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
    // La URL se libera un momento después: revocarla de inmediato puede
    // cancelar la descarga en algunos navegadores.
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return bytes.length;
}

/**
 * Nombre de archivo seguro: sin espacios ni caracteres que el sistema
 * operativo no admite en un nombre de archivo.
 */
function nombreArchivoSeguro(nombre) {
    return String(nombre)
        .trim()
        .replace(/[\\/:*?"<>|]+/g, '-')
        .replace(/\s+/g, '_')
        .replace(/-{2,}/g, '-');
}
