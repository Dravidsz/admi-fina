/* ============================================================================
   GUÍA DE RAZONES FINANCIERAS
   ----------------------------------------------------------------------------
   Razonamiento contable de cada razón del caso: qué mide, por qué se usa y
   cómo se lee con las cifras del aplicativo.

   · `GUIA_RAZONES` es la fuente única de verdad del contenido conceptual:
     la interfaz (módulo 5) y la documentación leen de aquí.
   · `lecturaGuia()` redacta la lectura del caso con los valores calculados:
     no es un texto fijo, cambia si el profesor edita una cuenta.

   Las 13 razones son las de la consigna 4.2.a del parcial de Administración
   Financiera. Cada una pertenece a una de las cuatro categorías contables
   declaradas en `CATEGORIAS_RAZONES` (js/data.js).
   ========================================================================== */

const GUIA_RAZONES = [
    /* ── Categoría 1 · Rentabilidad ─────────────────────────────────────── */
    {
        key: 'margenUtilidad',
        formula: 'Utilidad neta ÷ Ventas netas',
        mide: 'La utilidad neta que la empresa retiene de cada dólar de venta neta, una vez pagados el costo de ventas, los gastos de operación, los intereses y el impuesto sobre la renta.',
        para: 'Es la razón que separa el problema del ingreso del problema del costo: si las ventas crecen y el margen cae, la empresa no vende poco, vende con muy poco margen. Como su denominador son las ventas y no el capital, permite comparar rentabilidad entre empresas de tamaños muy distintos y a lo largo de los años, y no depende de cómo se financie la operación.'
    },
    {
        key: 'roa',
        formula: 'Utilidad neta ÷ Activo total',
        mide: 'El rendimiento que producen todos los recursos de la empresa (los activos), financiados tanto con deuda como con capital propio.',
        para: 'Mide el desempeño de la gerencia sin el efecto del apalancamiento, por eso es el punto de partida del sistema Du Pont y la referencia contra la que se compara el costo del capital. Si el ROA supera el costo del capital, el negocio crea valor con independencia de cómo se financie; si no lo supera, crecer sólo agrega riesgo.'
    },
    {
        key: 'roe',
        formula: 'Utilidad neta ÷ Capital contable',
        mide: 'El rendimiento que corresponde a los recursos propios de los accionistas, una vez pagada toda la deuda.',
        para: 'Es la razón que interesa al accionista y la que sustenta el valor de la acción (base de la relación P/U y de la valorización). Como no incluye el efecto del pasivo, se descompone en Du Pont (margen × rotación × apalancamiento) para saber si su caída proviene de la operación o del financiamiento.'
    },

    /* ── Categoría 2 · Utilización de activos ───────────────────────────── */
    {
        key: 'rotacionCxc',
        formula: 'Ventas netas ÷ Cuentas por cobrar netas',
        mide: 'Cuántas veces al año la cartera de clientes se convierte en ventas, es decir, cuántas veces se renueva lo que se cobró.',
        para: 'Mide la velocidad del ciclo de cobro y la eficacia de la política de crédito. El dinero inmovilizado en clientes no está en la caja: es capital de trabajo que la empresa financia a su cliente, con riesgo de incobrables. Es la contraparte del período promedio de cobranza y una de las razones que el banco exige para renovar una línea de crédito.'
    },
    {
        key: 'ppc',
        formula: 'Cuentas por cobrar netas ÷ (Ventas netas ÷ días comerciales)',
        mide: 'El número de días que, en promedio, tarda la empresa en cobrar una venta.',
        para: 'Expresa en días el mismo fenómeno que mide la rotación de cuentas por cobrar, y esa es la forma en que la gerencia fija los límites y los plazos de crédito: resulta más operativo decir «cobrar en 45 días» que «rotar 8.00 veces». Sirve para cuantificar el costo de relajar el crédito, porque cada día adicional de cobro inmoviliza caja; por eso es la razón clave para juzgar la calidad de las utilidades en la consigna 4.2.b.'
    },
    {
        key: 'rotacionInventario',
        formula: 'Ventas netas ÷ Inventario total',
        mide: 'Cuántas veces se renueva el inventario durante el año, es decir, cuántas veces la mercadería sale del almacén y se convierte en venta.',
        para: 'Mide cuánto tiempo está el capital detenido en bodega. Un inventario que rota poco encarece el capital de trabajo, eleva el riesgo de obsolescencia y de deterioro —crítico en esta industria, donde la resina es el insumo principal y su precio se encareció— y consume caja antes de convertirse en costo de ventas, lo que explica parte del rojo en el flujo de operación.'
    },
    {
        key: 'rotacionActivosFijos',
        formula: 'Ventas netas ÷ Activos fijos netos',
        mide: 'El ingreso que produce cada dólar de activos fijos netos (maquinaria, equipo de transporte, mobiliario y edificios).',
        para: 'Mide la productividad de la capacidad instalada: si cae, la planta o la maquinaria están ociosas y la inversión no se justifica. Es la razón que hace pertinente comprar maquinaria en lugar de crecer con la capacidad ya instalada, y la que se contrasta con el período promedio de cobranza para saber si hay capacidad ociosa que los clientes están financiando.'
    },
    {
        key: 'rotacionActivosTotales',
        formula: 'Ventas netas ÷ Activo total',
        mide: 'La eficiencia global del balance: cuántos dólares de venta genera cada dólar de activo, sea circulante, fijo o intangible.',
        para: 'Resume el aprovechamiento de todo el activo y es el segundo factor del sistema Du Pont. Por eso sirve para separar, dentro de la caída del ROE, qué parte es un problema de la operación (rotación), cuál del margen y cuál del apalancamiento; es el eslabón que conecta el balance con la rentabilidad.'
    },

    /* ── Categoría 3 · Liquidez ─────────────────────────────────────────── */
    {
        key: 'razonCirculante',
        formula: 'Activo circulante ÷ Pasivo circulante',
        mide: 'Cuántos dólares de activo circulante hay por cada dólar de pasivo circulante.',
        para: 'El pasivo circulante se cancela con el ciclo normal de la empresa (caja, cuentas por cobrar e inventarios), así que la razón compara lo que se convierte en dinero pronto contra lo que vence pronto. Por debajo de 1.00 el capital de trabajo es negativo: la operación se financia con deuda. Se lee siempre junto a la razón rápida, porque el inventario no se convierte en efectivo con la misma rapidez que la cartera.'
    },
    {
        key: 'razonRapida',
        formula: '(Activo circulante − Inventario total) ÷ Pasivo circulante',
        mide: 'Cuántos dólares de activo circulante, excluyendo el inventario, hay por cada dólar de pasivo circulante.',
        para: 'Es la prueba estricta de liquidez: el inventario no es efectivo hasta que se vende, y aquí puede tener que venderse con descuento. Si la razón rápida cae por debajo de 1.00, la empresa no cubre sus obligaciones de corto plazo sin liquidar inventario, lo que la obliga a vender a pérdida o a financiarse de urgencia. Para el banco es la prueba de si la línea de crédito realmente cubre la operación.'
    },

    /* ── Categoría 4 · Utilización de deudas ─────────────────────────────── */
    {
        key: 'deudasActivos',
        formula: 'Pasivo total ÷ Activo total',
        mide: 'Qué proporción del activo total está financiada con deuda en lugar de capital propio.',
        para: 'Mide el nivel de apalancamiento y, con él, el riesgo financiero: a mayor proporción, menos margen de maniobra frente a una caída de las ventas. Sirve para comparar el endeudamiento con la industria y con el capital contable (deuda sobre patrimonio), y es el factor de apalancamiento del Du Pont (1 ÷ (1 − d)), que explica por qué el ROE puede superar al ROA.'
    },
    {
        key: 'rotacionInteresGanado',
        formula: 'UAII ÷ Gastos por intereses',
        mide: 'Cuántas veces la utilidad operativa antes de intereses e impuestos cubre el gasto de intereses del ejercicio.',
        para: 'Mide la capacidad de pago de los intereses con el resultado de las operaciones, sin las partidas extraordinarias y sin el ISR, que no son recurrentes ni dinerarios. Un valor de 1.00 significa que la operación apenas cubre el interés: por debajo de 1.00, la empresa no financia ni la deuda. Es la primera prueba que aplica un banco al decidir una línea de crédito.'
    },
    {
        key: 'coberturaCargosFijos',
        formula: '(UAII + Arrendamientos) ÷ (Intereses + Arrendamientos)',
        mide: 'Cuántas veces la utilidad operativa, sumando el gasto de arrendamiento, cubre las cargas fijas totales del ejercicio (intereses más arrendamientos).',
        para: 'Es la razón más conservadora de solvencia: incluye el arrendamiento porque es un gasto fijo contractual aunque no figure como deuda en el balance, y una empresa alquilada tiene esa obligación fija frente al arrendador. Si es menor que 1.00, los ingresos actuales no cubren las obligaciones fijas, de modo que la empresa no puede pagar dividendos ni amortizar deuda con su operación: mide la capacidad de servicio de la deuda.'
    }
];

/* ═══════════════════════════════════════════════════════════════════════════
   LECTURA DEL CASO
   ═══════════════════════════════════════════════════════════════════════════ */

/**
 * Variación porcentual entre dos cifras. Devuelve null cuando la base es
 * cero o el valor no es numérico: en ese caso la lectura omite el dato
 * en lugar de mostrar un porcentaje engañoso.
 */
function variacionPct(desde, hasta) {
    if (!esNumero(desde) || !esNumero(hasta) || desde === 0) return null;
    return ((hasta - desde) / Math.abs(desde)) * 100;
}

/** Signo legible de una variación: «+8.58 %». */
function conSigno(pct) {
    if (!esNumero(pct)) return TEXTO_SIN_DATOS;
    return (pct > 0 ? '+' : '') + fmtPct(pct);
}

/**
 * Coeficiente sin el sufijo «×», para redactar en prosa: «2.42 veces».
 * La tabla de razones muestra «2.42×»; el texto dice «2.42 veces».
 */
function fmtVeces(valor, decimales = 2) {
    if (!esNumero(valor)) return TEXTO_SIN_DATOS;
    return redondear(valor, decimales).toLocaleString(LOCALE_MONEDA, {
        minimumFractionDigits: decimales,
        maximumFractionDigits: decimales
    });
}

/**
 * Redacta la lectura de una razón con las cifras calculadas.
 *
 * @param {string} key    Clave de la razón.
 * @param {object} ctx    Contexto con ratios, estados de resultados, balances
 *                        y Du Pont de los dos años.
 * @returns {string} Lectura en prosa, o cadena vacía si no hay dato.
 */
function lecturaGuia(key, ctx) {
    const r24 = ctx.ratios[2024][key];
    const r25 = ctx.ratios[2025][key];
    const inc24 = ctx.inc[2024];
    const inc25 = ctx.inc[2025];
    const bal24 = ctx.bal[2024];
    const bal25 = ctx.bal[2025];
    const ref = r24.ref;
    const refTxt = ctx.formato(ref);
    const v24 = ctx.formato(r24.value);
    const v25 = ctx.formato(r25.value);
    // En prosa las razones se leen sin el sufijo «×»: «2.42 veces».
    const p24 = ctx.plano(r24.value);
    const p25 = ctx.plano(r25.value);
    const pRef = ctx.plano(ref);

    const ventasCrec = variacionPct(inc24.ventasNetas, inc25.ventasNetas);
    const costoCrec = variacionPct(inc24.costoVentas, inc25.costoVentas);
    const cxcCrec = bal25.cxcNetas - bal24.cxcNetas;
    const invCrec = bal25.inventarioTotal - bal24.inventarioTotal;
    const capitalTrabajo24 = bal24.activoCirculante - bal24.pasivoCirculante;
    const capitalTrabajo25 = bal25.activoCirculante - bal25.pasivoCirculante;
    const dupont = ctx.dupont;

    switch (key) {
        case 'margenUtilidad':
            return `Por cada dólar de venta neta la empresa retuvo ${v25} de utilidad en 2025, frente a ${v24} en 2024 (industria ${refTxt}). Las ventas netas llegaron a ${usd(inc25.ventasNetas)} (${conSigno(ventasCrec)}), pero el costo de ventas ${conSigno(costoCrec)}: el costo absorbió todo el crecimiento de la venta, y por eso el margen se comprimió.`;

        case 'roa':
            return `Cada dólar de activo total produjo ${v25} de utilidad neta en 2025, contra ${v24} en 2024 (industria ${refTxt}). Como no incluye el efecto de la deuda, mide el desempeño de la operación: en el Du Pont, el margen explica ${fmtPuntos(dupont.aportes.margen)} p.p. de la caída del ROE, de modo que el deterioro es operativo y no de financiamiento.`;

        case 'roe':
            return `Los recursos propios de los accionistas rindieron ${v25} en 2025, frente a ${v24} en 2024 (industria ${refTxt}). Sigue por encima del ROA (${ctx.formato(ctx.ratios[2025].roa.value)}) porque el apalancamiento multiplica el rendimiento del activo, pero el Du Pont atribuye ${fmtPuntos(dupont.aportes.margen)} p.p. de la caída al margen, ${fmtPuntos(dupont.aportes.rotacion)} p.p. a la rotación y ${fmtPuntos(dupont.aportes.apalancamiento)} p.p. al apalancamiento.`;

        case 'rotacionCxc':
            return `La cartera se renovó ${p25} veces al año en 2025, contra ${p24} en 2024 (industria ${pRef}): el crédito se cobra ${p25} veces al año en lugar de ${p24}. Las cuentas por cobrar netas crecieron ${usd(cxcCrec)} y esa plata es capital de trabajo que la empresa financia a sus clientes.`;

        case 'ppc':
            return `La venta se cobra en ${v25} en 2025, frente a ${v24} en 2024 (industria ${refTxt}). Cada día de más equivale a ${usd(inc25.ventasNetas / ctx.dias)} de caja detenida; el retraso es la consecuencia contable de haber relajado la política de crédito.`;

        case 'rotacionInventario':
            return `El inventario se renovó ${p25} veces al año en 2025, contra ${p24} en 2024 (industria ${pRef}). El inventario total subió ${usd(invCrec)}, de modo que hay más capital en bodega y menos caja disponible: el aumento coincide con la caída del flujo de operación.`;

        case 'rotacionActivosFijos':
            return `Por cada dólar de activos fijos netos la empresa vendió ${p25} en 2025, contra ${p24} en 2024 (industria ${pRef}). La compra de maquinaria, equipo y mobiliario amplió en 2025 la capacidad instalada más rápido que las ventas: por eso la rotación bajó y aparece capacidad ociosa financiada con deuda.`;

        case 'rotacionActivosTotales':
            return `Por cada dólar de activo total la empresa vendió ${p25} en 2025, contra ${p24} en 2024 (industria ${pRef}). Es el segundo factor del Du Pont y el que conecta el balance con la rentabilidad: su caída aporta ${fmtPuntos(dupont.aportes.rotacion)} p.p. a la variación del ROE, mucho menos que el margen.`;

        case 'razonCirculante':
            return `Hay ${p25} de activo circulante por cada dólar de pasivo circulante en 2025, frente a ${p24} en 2024 (industria ${pRef}). El capital de trabajo pasó de ${usd(capitalTrabajo24)} a ${usd(capitalTrabajo25)}: creció en dólares, pero no al ritmo del pasivo circulante.`;

        case 'razonRapida':
            return `Sin contar el inventario hay ${p25} de activo circulante por cada dólar de pasivo circulante en 2025, frente a ${p24} en 2024 (industria ${pRef}). Estar por debajo de 1.00 significa que la empresa no cubre sus obligaciones de corto plazo sin vender inventario: es la señal de alerta más dura del caso para el banco.`;

        case 'deudasActivos':
            return `El ${v25} del activo total está financiado con deuda, frente a ${v24} en 2024 (industria ${refTxt}). El apalancamiento es lo que mantiene el ROE (${ctx.formato(ctx.ratios[2025].roe.value)}) por encima del ROA (${ctx.formato(ctx.ratios[2025].roa.value)}), pero también lo que obliga a pagar intereses: el pasivo financió el dividendo y parte del crecimiento de activos.`;

        case 'rotacionInteresGanado':
            return `La utilidad operativa cubre el interés ${p25} veces en 2025, frente a ${p24} en 2024 (industria ${pRef}). Sigue por encima de 1.00, de modo que la operación todavía paga los intereses, pero con muy poca holgura: de hecho, la utilidad operativa cayó de ${usd(inc24.uaii)} a ${usd(inc25.uaii)} mientras el gasto por intereses subió de ${usd(inc24.intereses)} a ${usd(inc25.intereses)}.`;

        case 'coberturaCargosFijos':
            return `Las cargas fijas totales (intereses y arrendamientos) están cubiertas ${p25} veces por la utilidad operativa en 2025, frente a ${p24} en 2024 (industria ${pRef}). Es la prueba más estricta de solvencia: si bajara de 1.00, los ingresos del período no cubrirían las obligaciones fijas y la empresa no podría pagar dividendos ni amortizar deuda con su operación.`;

        default:
            return '';
    }
}
