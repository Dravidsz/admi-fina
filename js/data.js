/* =========================================================================
   data.js — Catálogo de cuentas, grupos, líneas y parámetros base.
   =========================================================================
   El modelo tiene tres capas, y cada una tiene una función distinta:

     · GRUPO    clasificación contable de la cuenta (activo, pasivo,
                capital o resultado). Es el nivel que administra el usuario.
     · LÍNEA    partida del balance general o del estado de resultados en
                la que se suma la cuenta. Es lo que hace que una cuenta
                nueva aparezca en el estado correcto sin tocar el motor.
     · CUENTA   registro con id, grupo, línea, naturaleza e importes.

   Reglas del identificador:
     · El id de una cuenta nueva se genera a partir del último id
       existente (el mayor) más uno: nunca se repite un id vivo.
     · El id de un grupo nuevo se deriva del nombre y, si ya existe, se
       le añade un sufijo numérico.
   ========================================================================= */

/**
 * Líneas de los estados financieros.
 *
 * Cada línea declara en qué partida aparece la cuenta, con qué signo
 * natural se suma y de qué clase contable es. El signo de la línea es el
 * que se propone al crear una cuenta en ella: las estimadoras y las
 * acumuladoras restan del total de su partida.
 *
 * `tipo` distingue las líneas del balance de las del estado de resultados.
 */
const LINEAS = [
    /* ── Activo circulante ───────────────────────────────────────────── */
    { id: 'caja', etiqueta: 'Caja y bancos', tipo: 'balance', clase: 'activo', seccion: 'activo_circulante', signo: 1, naturaleza: 'D' },
    { id: 'valores_negociables', etiqueta: 'Valores negociables', tipo: 'balance', clase: 'activo', seccion: 'activo_circulante', signo: 1, naturaleza: 'D' },
    { id: 'cxc', etiqueta: 'Cuentas por cobrar comerciales', tipo: 'balance', clase: 'activo', seccion: 'activo_circulante', signo: 1, naturaleza: 'D' },
    { id: 'estimacion_cxc', etiqueta: 'Estimación para cuentas incobrables', tipo: 'balance', clase: 'activo', seccion: 'activo_circulante', signo: -1, naturaleza: 'H' },
    { id: 'inventario', etiqueta: 'Inventarios', tipo: 'balance', clase: 'activo', seccion: 'activo_circulante', signo: 1, naturaleza: 'D' },
    { id: 'anticipados', etiqueta: 'Gastos pagados por anticipado', tipo: 'balance', clase: 'activo', seccion: 'activo_circulante', signo: 1, naturaleza: 'D' },

    /* ── Activo fijo y otros activos ─────────────────────────────────── */
    { id: 'terrenos', etiqueta: 'Terrenos', tipo: 'balance', clase: 'activo', seccion: 'activo_fijo', signo: 1, naturaleza: 'D' },
    { id: 'edificios', etiqueta: 'Edificios', tipo: 'balance', clase: 'activo', seccion: 'activo_fijo', signo: 1, naturaleza: 'D' },
    { id: 'maquinaria', etiqueta: 'Maquinaria y equipo', tipo: 'balance', clase: 'activo', seccion: 'activo_fijo', signo: 1, naturaleza: 'D' },
    { id: 'equipo_transporte', etiqueta: 'Equipo de transporte', tipo: 'balance', clase: 'activo', seccion: 'activo_fijo', signo: 1, naturaleza: 'D' },
    { id: 'mobiliario', etiqueta: 'Mobiliario y equipo de oficina', tipo: 'balance', clase: 'activo', seccion: 'activo_fijo', signo: 1, naturaleza: 'D' },
    { id: 'activo_fijo', etiqueta: 'Otros activos fijos', tipo: 'balance', clase: 'activo', seccion: 'activo_fijo', signo: 1, naturaleza: 'D' },
    { id: 'depreciacion_acumulada', etiqueta: 'Depreciación acumulada', tipo: 'balance', clase: 'activo', seccion: 'activo_fijo', signo: -1, naturaleza: 'H' },
    { id: 'intangibles', etiqueta: 'Activos intangibles', tipo: 'balance', clase: 'activo', seccion: 'otros_activos', signo: 1, naturaleza: 'D' },
    { id: 'amortizacion_acumulada', etiqueta: 'Amortización acumulada', tipo: 'balance', clase: 'activo', seccion: 'otros_activos', signo: -1, naturaleza: 'H' },
    { id: 'inversiones', etiqueta: 'Inversiones a largo plazo', tipo: 'balance', clase: 'activo', seccion: 'otros_activos', signo: 1, naturaleza: 'D' },

    /* ── Pasivos ─────────────────────────────────────────────────────── */
    { id: 'proveedores', etiqueta: 'Cuentas por pagar a proveedores', tipo: 'balance', clase: 'pasivo', seccion: 'pasivo_circulante', signo: 1, naturaleza: 'H' },
    { id: 'documentos_pagar', etiqueta: 'Documentos por pagar', tipo: 'balance', clase: 'pasivo', seccion: 'pasivo_circulante', signo: 1, naturaleza: 'H' },
    { id: 'gastos_acumulados', etiqueta: 'Gastos acumulados por pagar', tipo: 'balance', clase: 'pasivo', seccion: 'pasivo_circulante', signo: 1, naturaleza: 'H' },
    { id: 'isr_por_pagar', etiqueta: 'Impuesto sobre la renta por pagar', tipo: 'balance', clase: 'pasivo', seccion: 'pasivo_circulante', signo: 1, naturaleza: 'H' },
    { id: 'porcion_corriente', etiqueta: 'Porción corriente de la deuda a largo plazo', tipo: 'balance', clase: 'pasivo', seccion: 'pasivo_circulante', signo: 1, naturaleza: 'H' },
    { id: 'dividendos_por_pagar', etiqueta: 'Dividendos por pagar', tipo: 'balance', clase: 'pasivo', seccion: 'pasivo_circulante', signo: 1, naturaleza: 'H' },
    { id: 'prestamo_largo', etiqueta: 'Préstamo bancario a largo plazo', tipo: 'balance', clase: 'pasivo', seccion: 'pasivo_largo', signo: 1, naturaleza: 'H' },
    { id: 'bonos', etiqueta: 'Bonos por pagar', tipo: 'balance', clase: 'pasivo', seccion: 'pasivo_largo', signo: 1, naturaleza: 'H' },

    /* ── Capital ─────────────────────────────────────────────────────── */
    { id: 'capital_comun', etiqueta: 'Capital común', tipo: 'balance', clase: 'capital', seccion: 'capital', signo: 1, naturaleza: 'H' },
    { id: 'capital_exceso', etiqueta: 'Capital pagado en exceso del valor nominal', tipo: 'balance', clase: 'capital', seccion: 'capital', signo: 1, naturaleza: 'H' },
    { id: 'retenidas', etiqueta: 'Utilidades retenidas', tipo: 'balance', clase: 'capital', seccion: 'retenidas', signo: 1, naturaleza: 'H' },

    /* ── Estado de resultados ────────────────────────────────────────── */
    { id: 'r_ventas', etiqueta: 'Ventas brutas', tipo: 'resultado', clase: 'resultado', signo: 1, naturaleza: 'H' },
    { id: 'r_devoluciones', etiqueta: 'Devoluciones y descuentos sobre ventas', tipo: 'resultado', clase: 'resultado', signo: 1, naturaleza: 'D', resta: true },
    { id: 'r_costo_materiales', etiqueta: 'Costo de materiales', tipo: 'resultado', clase: 'resultado', signo: 1, naturaleza: 'D' },
    { id: 'r_mano_obra', etiqueta: 'Mano de obra directa', tipo: 'resultado', clase: 'resultado', signo: 1, naturaleza: 'D' },
    { id: 'r_cif', etiqueta: 'Costos indirectos de fabricación', tipo: 'resultado', clase: 'resultado', signo: 1, naturaleza: 'D' },
    { id: 'r_costo_ventas', etiqueta: 'Otros costos de ventas', tipo: 'resultado', clase: 'resultado', signo: 1, naturaleza: 'D' },
    { id: 'r_gastos_operativos', etiqueta: 'Gastos de operación', tipo: 'resultado', clase: 'resultado', signo: 1, naturaleza: 'D' },
    { id: 'r_depreciacion', etiqueta: 'Gasto por depreciación', tipo: 'resultado', clase: 'resultado', signo: 1, naturaleza: 'D' },
    { id: 'r_amortizacion', etiqueta: 'Gasto por amortización', tipo: 'resultado', clase: 'resultado', signo: 1, naturaleza: 'D' },
    { id: 'r_ingresos_financieros', etiqueta: 'Ingresos financieros', tipo: 'resultado', clase: 'resultado', signo: 1, naturaleza: 'H' },
    { id: 'r_intereses', etiqueta: 'Gastos por intereses', tipo: 'resultado', clase: 'resultado', signo: 1, naturaleza: 'D', resta: true },
    { id: 'r_perdidas_extra', etiqueta: 'Pérdidas extraordinarias', tipo: 'resultado', clase: 'resultado', signo: 1, naturaleza: 'D', resta: true },
    { id: 'r_isr', etiqueta: 'Impuesto sobre la renta del periodo', tipo: 'resultado', clase: 'resultado', signo: 1, natureza: 'D' },
    { id: 'r_dividendos', etiqueta: 'Dividendos declarados', tipo: 'resultado', clase: 'resultado', signo: 1, naturaleza: 'D' },

    /* ── Línea de reserva ────────────────────────────────────────────── */
    { id: 'sin_definir', etiqueta: 'Sin línea (no aparece en los estados)', tipo: 'ninguno', clase: 'ninguno', signo: 1, naturaleza: 'D' }
];

/**
 * Grupos contables del caso base.
 *
 * `clase` dice a qué familia contable pertenece el grupo y `linea` es la
 * línea que se propone por omisión al crear una cuenta en él (null cuando
 * el grupo reparte sus cuentas en varias líneas: entonces hay que elegir).
 */
const GRUPOS_BASE = [
    { id: 'activo_corriente', nombre: 'Activo circulante', clase: 'activo', linea: null },
    { id: 'activo_fijo', nombre: 'Activo fijo', clase: 'activo', linea: 'activo_fijo' },
    { id: 'otros_activos', nombre: 'Otros activos', clase: 'activo', linea: null },
    { id: 'deprec_acumulada', nombre: 'Depreciación acumulada', clase: 'activo', linea: 'depreciacion_acumulada' },
    { id: 'amort_acumulada', nombre: 'Amortización acumulada', clase: 'activo', linea: 'amortizacion_acumulada' },
    { id: 'correctora_cxc', nombre: 'Correctora de cuentas por cobrar', clase: 'activo', linea: 'estimacion_cxc' },
    { id: 'pasivo_corriente', nombre: 'Pasivo circulante', clase: 'pasivo', linea: null },
    { id: 'pasivo_largo', nombre: 'Pasivo a largo plazo', clase: 'pasivo', linea: null },
    { id: 'capital', nombre: 'Capital', clase: 'capital', linea: null },
    { id: 'retenidas', nombre: 'Utilidades retenidas', clase: 'capital', linea: 'retenidas' },
    { id: 'ventas', nombre: 'Ventas', clase: 'resultado', linea: 'r_ventas' },
    { id: 'devoluciones', nombre: 'Devoluciones y descuentos', clase: 'resultado', linea: 'r_devoluciones' },
    { id: 'costo_ventas', nombre: 'Costo de ventas', clase: 'resultado', linea: null },
    { id: 'gasto_operativo', nombre: 'Gasto operativo', clase: 'resultado', linea: 'r_gastos_operativos' },
    { id: 'ingreso_financiero', nombre: 'Ingreso financiero', clase: 'resultado', linea: 'r_ingresos_financieros' },
    { id: 'intereses', nombre: 'Intereses', clase: 'resultado', linea: 'r_intereses' },
    { id: 'perdida_extra', nombre: 'Pérdidas extraordinarias', clase: 'resultado', linea: 'r_perdidas_extra' },
    { id: 'isr_periodo', nombre: 'ISR del periodo', clase: 'resultado', linea: 'r_isr' },
    { id: 'dividendo', nombre: 'Dividendos declarados', clase: 'resultado', linea: 'r_dividendos' }
];

const DEFAULT_ACCOUNTS = [
    { id: 1, cuenta: "Activos intangibles (software y licencias)", grupo: "otros_activos", linea: "intangibles", naturaleza: "D", saldo_2023: 320000, saldo_2024: 350000, debe_2025: 410000, haber_2025: 0 },
    { id: 2, cuenta: "Amortización acumulada de intangibles", grupo: "amort_acumulada", linea: "amortizacion_acumulada", signo: -1, naturaleza: "H", saldo_2023: 110000, saldo_2024: 150000, debe_2025: 0, haber_2025: 194000 },
    { id: 3, cuenta: "Arrendamientos", grupo: "gasto_operativo", linea: "r_gastos_operativos", naturaleza: "D", saldo_2023: null, saldo_2024: 144000, debe_2025: 156000, haber_2025: 0 },
    { id: 4, cuenta: "Bonos por pagar", grupo: "pasivo_largo", linea: "bonos", naturaleza: "H", saldo_2023: 800000, saldo_2024: 800000, debe_2025: 0, haber_2025: 800000 },
    { id: 5, cuenta: "Caja y bancos", grupo: "activo_corriente", linea: "caja", naturaleza: "D", saldo_2023: 310000, saldo_2024: 437250, debe_2025: 337750, haber_2025: 0 },
    { id: 6, cuenta: "Capital común", grupo: "capital", linea: "capital_comun", naturaleza: "H", saldo_2023: 1000000, saldo_2024: 1000000, debe_2025: 0, haber_2025: 1000000 },
    { id: 7, cuenta: "Capital pagado en exceso del valor nominal", grupo: "capital", linea: "capital_exceso", naturaleza: "H", saldo_2023: 400000, saldo_2024: 400000, debe_2025: 0, haber_2025: 400000 },
    { id: 8, cuenta: "Costo de materiales", grupo: "costo_ventas", linea: "r_costo_materiales", naturaleza: "D", saldo_2023: null, saldo_2024: 3430000, debe_2025: 3910000, haber_2025: 0 },
    { id: 9, cuenta: "Costos indirectos de fabricación", grupo: "costo_ventas", linea: "r_cif", naturaleza: "D", saldo_2023: null, saldo_2024: 857000, debe_2025: 946000, haber_2025: 0 },
    { id: 10, cuenta: "Cuentas por cobrar comerciales", grupo: "activo_corriente", linea: "cxc", naturaleza: "D", saldo_2023: 980000, saldo_2024: 1060000, debe_2025: 1335000, haber_2025: 0 },
    { id: 11, cuenta: "Cuentas por pagar a proveedores", grupo: "pasivo_corriente", linea: "proveedores", naturaleza: "H", saldo_2023: 610000, saldo_2024: 655000, debe_2025: 0, haber_2025: 780000 },
    { id: 12, cuenta: "Depreciación acumulada", grupo: "deprec_acumulada", linea: "depreciacion_acumulada", signo: -1, naturaleza: "H", saldo_2023: 1950000, saldo_2024: 2280000, debe_2025: 0, haber_2025: 2662000 },
    { id: 13, cuenta: "Devoluciones y descuentos sobre ventas", grupo: "devoluciones", linea: "r_devoluciones", naturaleza: "D", saldo_2023: null, saldo_2024: 175000, debe_2025: 229000, haber_2025: 0 },
    { id: 14, cuenta: "Dividendos decretados", grupo: "dividendo", linea: "r_dividendos", naturaleza: "D", saldo_2023: null, saldo_2024: 183000, debe_2025: 83000, haber_2025: 0 },
    { id: 15, cuenta: "Dividendos por pagar", grupo: "pasivo_corriente", linea: "dividendos_por_pagar", naturaleza: "H", saldo_2023: 40000, saldo_2024: 46000, debe_2025: 0, haber_2025: 40000 },
    { id: 16, cuenta: "Documentos por pagar (préstamo bancario a corto plazo)", grupo: "pasivo_corriente", linea: "documentos_pagar", naturaleza: "H", saldo_2023: 300000, saldo_2024: 350000, debe_2025: 0, haber_2025: 520000 },
    { id: 17, cuenta: "Edificios", grupo: "activo_fijo", linea: "edificios", naturaleza: "D", saldo_2023: 1800000, saldo_2024: 1800000, debe_2025: 1800000, haber_2025: 0 },
    { id: 18, cuenta: "Equipo de transporte", grupo: "activo_fijo", linea: "equipo_transporte", naturaleza: "D", saldo_2023: 420000, saldo_2024: 480000, debe_2025: 600000, haber_2025: 0 },
    { id: 19, cuenta: "Estimación para cuentas incobrables", grupo: "correctora_cxc", linea: "estimacion_cxc", signo: -1, naturaleza: "H", saldo_2023: 29000, saldo_2024: 32000, debe_2025: 0, haber_2025: 40000 },
    { id: 20, cuenta: "Fletes y distribución", grupo: "gasto_operativo", linea: "r_gastos_operativos", naturaleza: "D", saldo_2023: null, saldo_2024: 215000, debe_2025: 248000, haber_2025: 0 },
    { id: 21, cuenta: "Gasto por amortización de intangibles", grupo: "gasto_operativo", linea: "r_amortizacion", naturaleza: "D", saldo_2023: null, saldo_2024: 40000, debe_2025: 44000, haber_2025: 0 },
    { id: 22, cuenta: "Gasto por depreciación", grupo: "gasto_operativo", linea: "r_depreciacion", naturaleza: "D", saldo_2023: null, saldo_2024: 330000, debe_2025: 382000, haber_2025: 0 },
    { id: 23, cuenta: "Gastos acumulados por pagar", grupo: "pasivo_corriente", linea: "gastos_acumulados", naturaleza: "H", saldo_2023: 185000, saldo_2024: 198000, debe_2025: 0, haber_2025: 214000 },
    { id: 24, cuenta: "Gastos pagados por anticipado", grupo: "activo_corriente", linea: "anticipados", naturaleza: "D", saldo_2023: 60000, saldo_2024: 65000, debe_2025: 72000, haber_2025: 0 },
    { id: 25, cuenta: "Gastos por intereses", grupo: "intereses", linea: "r_intereses", naturaleza: "D", saldo_2023: null, saldo_2024: 165000, debe_2025: 214000, haber_2025: 0 },
    { id: 26, cuenta: "Honorarios profesionales", grupo: "gasto_operativo", linea: "r_gastos_operativos", naturaleza: "D", saldo_2023: null, saldo_2024: 52000, debe_2025: 61000, haber_2025: 0 },
    { id: 27, cuenta: "Impuesto sobre la renta del periodo", grupo: "isr_periodo", linea: "r_isr", naturaleza: "D", saldo_2023: null, saldo_2024: 152750, debe_2025: 69500, haber_2025: 0 },
    { id: 28, cuenta: "Impuesto sobre la renta por pagar", grupo: "pasivo_corriente", linea: "isr_por_pagar", naturaleza: "H", saldo_2023: 95000, saldo_2024: 110000, debe_2025: 0, haber_2025: 88000 },
    { id: 29, cuenta: "Ingresos financieros", grupo: "ingreso_financiero", linea: "r_ingresos_financieros", naturaleza: "H", saldo_2023: null, saldo_2024: 18000, debe_2025: 0, haber_2025: 12000 },
    { id: 30, cuenta: "Inventario de materia prima", grupo: "activo_corriente", linea: "inventario", naturaleza: "D", saldo_2023: 410000, saldo_2024: 445000, debe_2025: 540000, haber_2025: 0 },
    { id: 31, cuenta: "Inventario de productos en proceso", grupo: "activo_corriente", linea: "inventario", naturaleza: "D", saldo_2023: 140000, saldo_2024: 150000, debe_2025: 165000, haber_2025: 0 },
    { id: 32, cuenta: "Inventario de productos terminados", grupo: "activo_corriente", linea: "inventario", naturaleza: "D", saldo_2023: 520000, saldo_2024: 560000, debe_2025: 735000, haber_2025: 0 },
    { id: 33, cuenta: "Inversiones a largo plazo", grupo: "otros_activos", linea: "inversiones", naturaleza: "D", saldo_2023: 250000, saldo_2024: 250000, debe_2025: 250000, haber_2025: 0 },
    { id: 34, cuenta: "Mano de obra directa", grupo: "costo_ventas", linea: "r_mano_obra", naturaleza: "D", saldo_2023: null, saldo_2024: 1286000, debe_2025: 1415000, haber_2025: 0 },
    { id: 35, cuenta: "Mantenimiento", grupo: "gasto_operativo", linea: "r_gastos_operativos", naturaleza: "D", saldo_2023: null, saldo_2024: 86000, debe_2025: 104000, haber_2025: 0 },
    { id: 36, cuenta: "Maquinaria y equipo", grupo: "activo_fijo", linea: "maquinaria", naturaleza: "D", saldo_2023: 2600000, saldo_2024: 2850000, debe_2025: 3480000, haber_2025: 0 },
    { id: 37, cuenta: "Mobiliario y equipo de oficina", grupo: "activo_fijo", linea: "mobiliario", naturaleza: "D", saldo_2023: 210000, saldo_2024: 230000, debe_2025: 255000, haber_2025: 0 },
    { id: 38, cuenta: "Otros gastos generales", grupo: "gasto_operativo", linea: "r_gastos_operativos", naturaleza: "D", saldo_2023: null, saldo_2024: 48000, debe_2025: 57000, haber_2025: 0 },
    { id: 39, cuenta: "Pérdidas extraordinarias", grupo: "perdida_extra", linea: "r_perdidas_extra", naturaleza: "D", saldo_2023: null, saldo_2024: 25000, debe_2025: 38000, haber_2025: 0 },
    { id: 40, cuenta: "Porción corriente de la deuda a largo plazo", grupo: "pasivo_corriente", linea: "porcion_corriente", naturaleza: "H", saldo_2023: 200000, saldo_2024: 200000, debe_2025: 0, haber_2025: 250000 },
    { id: 41, cuenta: "Préstamo bancario a largo plazo", grupo: "pasivo_largo", linea: "prestamo_largo", naturaleza: "H", saldo_2023: 1400000, saldo_2024: 1250000, debe_2025: 0, haber_2025: 1600000 },
    { id: 42, cuenta: "Publicidad y mercadeo", grupo: "gasto_operativo", linea: "r_gastos_operativos", naturaleza: "D", saldo_2023: null, saldo_2024: 172000, debe_2025: 215000, haber_2025: 0 },
    { id: 43, cuenta: "Seguros", grupo: "gasto_operativo", linea: "r_gastos_operativos", naturaleza: "D", saldo_2023: null, saldo_2024: 64000, debe_2025: 70000, haber_2025: 0 },
    { id: 44, cuenta: "Servicios públicos", grupo: "gasto_operativo", linea: "r_gastos_operativos", naturaleza: "D", saldo_2023: null, saldo_2024: 118000, debe_2025: 131000, haber_2025: 0 },
    { id: 45, cuenta: "Sueldos administrativos", grupo: "gasto_operativo", linea: "r_gastos_operativos", naturaleza: "D", saldo_2023: null, saldo_2024: 520000, debe_2025: 566000, haber_2025: 0 },
    { id: 46, cuenta: "Sueldos y comisiones de ventas", grupo: "gasto_operativo", linea: "r_gastos_operativos", naturaleza: "D", saldo_2023: null, saldo_2024: 430000, debe_2025: 488000, haber_2025: 0 },
    { id: 47, cuenta: "Terrenos", grupo: "activo_fijo", linea: "terrenos", naturaleza: "D", saldo_2023: 650000, saldo_2024: 650000, debe_2025: 650000, haber_2025: 0 },
    { id: 48, cuenta: "Utilidades retenidas", grupo: "retenidas", linea: "retenidas", naturaleza: "H", saldo_2023: 1701000, saldo_2024: 1976250, debe_2025: 0, haber_2025: 1976250 },
    { id: 49, cuenta: "Valores negociables", grupo: "activo_corriente", linea: "valores_negociables", naturaleza: "D", saldo_2023: 150000, saldo_2024: 120000, debe_2025: 60000, haber_2025: 0 },
    { id: 50, cuenta: "Ventas brutas", grupo: "ventas", linea: "r_ventas", naturaleza: "H", saldo_2023: null, saldo_2024: 8750000, debe_2025: 0, haber_2025: 9540000 }
];

const DEFAULT_PARAMS = {
    moneda: "USD",
    acciones: 200000,
    valor_nominal: 5.00,
    isr: 0.25,
    dias_comerciales: 360,
    ventas_credito_pct: 100,
    productos: {
        garrafones: { unidades: 1160000, precio: 4.50 },
        cubetas: { unidades: 480000, precio: 9.00 }
    },
    precio_mercado_2024: "",
    precio_mercado_2025: "",
    referencias: {
        margen_utilidad: 0.045,
        roa: 0.055,
        roe: 0.115,
        rotacion_cxc: 8.00,
        ppc: 45,
        rotacion_inventario: 7.00,
        rotacion_activos_fijos: 2.40,
        rotacion_activos_totales: 1.25,
        razon_circulante: 1.90,
        razon_rapida: 1.10,
        deudas_a_activos: 0.50,
        rotacion_interes_ganado: 4.50,
        cobertura_cargos_fijos: 3.00
    }
};

// Categorías contables de razones financieras (consigna 4.2.a del caso).
// Fuente única de verdad: cada categoría declara las razones que contiene.
const CATEGORIAS_RAZONES = [
    {
        id: 'rentabilidad',
        nombre: 'Rentabilidad',
        descripcion: 'Mide la capacidad de la empresa para generar utilidades: margen sobre ventas, retorno sobre los activos (ROA) y retorno sobre el capital (ROE).',
        razones: ['margenUtilidad', 'roa', 'roe']
    },
    {
        id: 'utilizacion_activos',
        nombre: 'Utilización de activos',
        descripcion: 'Evalúa la eficiencia con que se aprovechan los activos: velocidad de cobro, rotación de inventarios, de activos fijos y de activos totales.',
        razones: ['rotacionCxc', 'ppc', 'rotacionInventario', 'rotacionActivosFijos', 'rotacionActivosTotales']
    },
    {
        id: 'liquidez',
        nombre: 'Liquidez',
        descripcion: 'Verifica la capacidad de la empresa para atender sus obligaciones de corto plazo con los activos circulantes.',
        razones: ['razonCirculante', 'razonRapida']
    },
    {
        id: 'utilizacion_deudas',
        nombre: 'Utilización de deudas',
        descripcion: 'Analiza el nivel de endeudamiento y la capacidad de pago de intereses y cargos fijos.',
        razones: ['deudasActivos', 'rotacionInteresGanado', 'coberturaCargosFijos']
    }
];

/**
 * Líneas que forman los gastos de operación del estado de resultados.
 * La lista se deriva de las líneas: así, una cuenta agregada por el
 * usuario con la línea «Gastos de operación» entra en el estado sin que
 * haya que tocar el motor.
 */
const LINEAS_GASTOS_OPERATIVOS = ['r_gastos_operativos', 'r_depreciacion', 'r_amortizacion'];

/**
 * Reglas de contrapartida verificadas contra el propio validador del motor.
 * Cada regla dice qué clase de cuenta es y cuál es su contrapartida
 * principal; el resto de candidatos son las alternativas válidas.
 *
 *   clase 'caja'    → el efectivo es la contrapartida; el movimiento explica
 *                      el resto de las cuentas.
 *   clase 'activo'  → contrapartida en efectivo o en un pasivo.
 *   clase 'pasivo'  → contrapartida en el activo que lo justifica.
 *   clase 'capital' → contrapartida en efectivo.
 *   clase 'gasto'   → gasto monetario: efectivo + cadena del ISR.
 *   clase 'gasto_no_efectivo' → gasto contra una cuenta acumuladora.
 *   clase 'ingreso' → ingreso monetario: efectivo o cartera + cadena ISR.
 *   clase 'dividendo' → reparto de utilidad: efectivo o dividendos por pagar.
 *   clase 'control' → cuenta de control (ISR del periodo).
 *   clase 'retenidas' → saldo de apertura: no se edita.
 */
const REGLAS_CONTRAPARTIDA = {
    // ── Activo circulante ────────────────────────────────────────────────
    5:  { clase: 'caja',    candidatos: [10, 11, 16, 28, 30, 41, 49] },
    10: { clase: 'activo',  contraparte: { id: 5, signo: -1 }, candidatos: [11, 16, 28] },
    24: { clase: 'activo',  contraparte: { id: 5, signo: -1 }, candidatos: [11, 16] },
    30: { clase: 'activo',  contraparte: { id: 5, signo: -1 }, candidatos: [11] },
    31: { clase: 'activo',  contraparte: { id: 5, signo: -1 }, candidatos: [11] },
    32: { clase: 'activo',  contraparte: { id: 5, signo: -1 }, candidatos: [11] },
    49: { clase: 'activo',  contraparte: { id: 5, signo: -1 }, candidatos: [11] },
    // ── Activo fijo e intangibles ────────────────────────────────────────
    36: { clase: 'activo',  contraparte: { id: 5, signo: -1 }, candidatos: [41, 16, 40] },
    17: { clase: 'activo',  contraparte: { id: 5, signo: -1 }, candidatos: [41, 16, 40] },
    18: { clase: 'activo',  contraparte: { id: 5, signo: -1 }, candidatos: [41, 16, 40] },
    37: { clase: 'activo',  contraparte: { id: 5, signo: -1 }, candidatos: [41, 16, 40] },
    47: { clase: 'activo',  contraparte: { id: 5, signo: -1 }, candidatos: [41, 16, 40] },
    1:  { clase: 'activo',  contraparte: { id: 5, signo: -1 }, candidatos: [41, 16, 40] },
    33: { clase: 'activo',  contraparte: { id: 5, signo: -1 }, candidatos: [5] },
    // ── Correttoras ───────────────────────────────────────────────────────
    12: { clase: 'activo',  contraparte: { id: 22, signo: 1 }, candidatos: [22, 5] },
    2:  { clase: 'activo',  contraparte: { id: 21, signo: 1 }, candidatos: [21, 5] },
    19: { clase: 'activo',  contraparte: { id: 10, signo: 1 }, candidatos: [10, 5] },
    // ── Pasivos ───────────────────────────────────────────────────────────
    11: { clase: 'pasivo',  contraparte: { id: 30, signo: 1 }, candidatos: [31, 32, 8, 9, 34, 5] },
    16: { clase: 'pasivo',  contraparte: { id: 5, signo: 1 }, candidatos: [25, 36, 40, 41] },
    23: { clase: 'pasivo',  contraparte: { id: 5, signo: 1 }, candidatos: [45, 20, 44] },
    28: { clase: 'pasivo',  contraparte: { id: 5, signo: 1 }, candidatos: [27] },
    40: { clase: 'pasivo',  contraparte: { id: 41, signo: 1 }, candidatos: [16, 5] },
    41: { clase: 'pasivo',  contraparte: { id: 5, signo: 1 }, candidatos: [40, 16, 36] },
    15: { clase: 'pasivo',  contraparte: { id: 14, signo: 1 }, candidatos: [5, 14] },
    // ── Capital ───────────────────────────────────────────────────────────
    6:  { clase: 'capital', contraparte: { id: 5, signo: -1 }, candidatos: [5] },
    7:  { clase: 'capital', contraparte: { id: 5, signo: -1 }, candidatos: [5] },
    48: { clase: 'retenidas', candidatos: [] },
    // ── Resultados ────────────────────────────────────────────────────────
    50: { clase: 'ingreso', contraparte: { id: 5, signo: 1 }, candidatos: [10] },
    29: { clase: 'ingreso', contraparte: { id: 5, signo: 1 }, candidatos: [10] },
    13: { clase: 'gasto',  contraparte: { id: 5, signo: -1 }, candidatos: [10, 5] },
    8:  { clase: 'gasto',  contraparte: { id: 5, signo: -1 }, candidatos: [30, 31, 32, 11] },
    9:  { clase: 'gasto',  contraparte: { id: 5, signo: -1 }, candidatos: [30, 31, 32, 11] },
    34: { clase: 'gasto',  contraparte: { id: 5, signo: -1 }, candidatos: [30, 31, 32, 11] },
    25: { clase: 'gasto',  contraparte: { id: 5, signo: -1 }, candidatos: [16, 41, 40] },
    39: { clase: 'gasto',  contraparte: { id: 5, signo: -1 }, candidatos: [5] },
    22: { clase: 'gasto_no_efectivo', contraparte: { id: 12, signo: 1 }, candidatos: [12] },
    21: { clase: 'gasto_no_efectivo', contraparte: { id: 2, signo: 1 }, candidatos: [2] },
    14: { clase: 'dividendo', contraparte: { id: 5, signo: -1 }, candidatos: [15] },
    27: { clase: 'control', contraparte: { id: 28, signo: 1 }, candidatos: [28] },
    3:  { clase: 'gasto',  contraparte: { id: 5, signo: -1 }, candidates: [5] },
    20: { clase: 'gasto',  contraparte: { id: 5, signo: -1 }, candidates: [5] },
    26: { clase: 'gasto',  contraparte: { id: 5, signo: -1 }, candidates: [5] },
    35: { clase: 'gasto',  contraparte: { id: 5, signo: -1 }, candidates: [5] },
    38: { clase: 'gasto',  contraparte: { id: 5, signo: -1 }, candidates: [5] },
    42: { clase: 'gasto',  contraparte: { id: 5, signo: -1 }, candidates: [5] },
    43: { clase: 'gasto',  contraparte: { id: 5, signo: -1 }, candidates: [5] },
    44: { clase: 'gasto',  contraparte: { id: 5, signo: -1 }, candidates: [5] },
    45: { clase: 'gasto',  contraparte: { id: 5, signo: -1 }, candidates: [5] },
    46: { clase: 'gasto',  contraparte: { id: 5, signo: -1 }, candidates: [5] }
};

/* ── Utilidades del catálogo ─────────────────────────────────────────── */

/** Línea por su id. Devuelve la línea de reserva si no existe. */
function lineaPorId(id) {
    return LINEAS.find(l => l.id === id) || LINEAS.find(l => l.id === 'sin_definir');
}

/** Grupo por su id. */
function grupoPorId(id) {
    return GRUPOS_BASE.find(g => g.id === id);
}

/**
 * Id de la siguiente cuenta: el del último id creado más uno.
 * Nunca reutiliza un id borrado ni repite uno vivo.
 */
function siguienteIdCuenta(accounts) {
    const mayor = accounts.reduce((max, acc) => {
        const id = parseInt(acc.id, 10);
        return esNumero(id) && id > max ? id : max;
    }, 0);
    return mayor + 1;
}

/**
 * Id de un grupo nuevo, derivado del nombre y único dentro del catálogo.
 * «Ingresos extraordinarios» → «ingresos_extraordinarios»; si ese id ya
 * existe se le añade «_2», «_3»… hasta encontrar uno libre.
 */
function generarIdGrupo(nombre, grupos) {
    const base = String(nombre || '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
    const raiz = base || 'grupo';
    let id = raiz;
    let n = 2;
    const existentes = new Set(grupos.map(g => g.id));
    while (existentes.has(id)) {
        id = `${raiz}_${n}`;
        n++;
    }
    return id;
}

/**
 * Completa una cuenta con los campos que le falten.
 * `ref` es la cuenta del caso base con el mismo id (o null si la cuenta es
 * nueva): de ella se toma lo que no se haya guardado.
 */
function normalizarCuenta(acc, ref) {
    const linea = acc.linea || (ref && ref.linea) || 'sin_definir';
    const lineaDef = lineaPorId(linea);
    const signo = acc.signo === undefined || acc.signo === null
        ? (ref && ref.signo !== undefined ? ref.signo : lineaDef.signo)
        : (acc.signo === -1 || acc.signo === '-1' ? -1 : 1);
    return {
        id: acc.id,
        cuenta: acc.cuenta !== undefined && acc.cuenta !== null ? acc.cuenta : (ref ? ref.cuenta : ''),
        grupo: acc.grupo || (ref ? ref.grupo : 'sin_definir'),
        linea,
        signo,
        naturaleza: acc.naturaleza || (ref ? ref.naturaleza : lineaDef.naturaleza),
        saldo_2023: acc.saldo_2023 === undefined ? (ref ? ref.saldo_2023 : null) : acc.saldo_2023,
        saldo_2024: acc.saldo_2024 === undefined ? (ref ? ref.saldo_2024 : null) : acc.saldo_2024,
        debe_2025: acc.debe_2025 === undefined ? (ref ? ref.debe_2025 : 0) : acc.debe_2025,
        haber_2025: acc.haber_2025 === undefined ? (ref ? ref.haber_2025 : 0) : acc.haber_2025
    };
}

/**
 * Fusiona el catálogo de grupos guardado con el de la base.
 * Lo guardado prima —un grupo borrado por el usuario no vuelve a
 * aparecer— y la base sólo completa los campos que falten.
 */
function fusionarGrupos(base, guardados) {
    if (!Array.isArray(guardados)) return base.map(g => Object.assign({}, g));
    const resultado = [];
    guardados.forEach(g => {
        if (!g || !g.id) return;
        const ref = base.find(b => b.id === g.id);
        const linea = g.linea !== undefined ? g.linea : (ref ? ref.linea : null);
        resultado.push({
            id: g.id,
            nombre: g.nombre || (ref ? ref.nombre : g.id),
            clase: g.clase || (ref ? ref.clase : 'activo'),
            linea: linea === '' ? null : linea
        });
    });
    return resultado;
}

/**
 * Almacenamiento local con degradación a memoria.
 *
 * No todos los navegadores dejan escribir en `localStorage`: Safari en
 * navegación privada lanza `QuotaExceededError` al guardar, y Firefox con
 * `dom.storage.enabled = false` —o cualquier navegador con las cookies de
 * terceros bloqueadas— lanza `SecurityError` al leer. Sin esta capa, una
 * captura en Safari privado abortaría al guardar y el usuario perdería su
 * trabajo sin aviso.
 *
 * Aquí la persistencia cae a un almacén en memoria: el aplicativo sigue
 * funcionando durante la sesión y `almacenamiento.disponible` avisa de que
 * los datos no sobrevivirán al cierre de la pestaña.
 */
const CLAVE_DATOS = 'altamira_data';

function crearAlmacenamiento() {
    try {
        const prueba = '__altamira_prueba__';
        window.localStorage.setItem(prueba, '1');
        window.localStorage.removeItem(prueba);
        return {
            disponible: true,
            get: clave => window.localStorage.getItem(clave),
            set: (clave, valor) => { window.localStorage.setItem(clave, valor); },
            remove: clave => { window.localStorage.removeItem(clave); }
        };
    } catch (e) {
        const memoria = {};
        return {
            disponible: false,
            get: clave => (Object.prototype.hasOwnProperty.call(memoria, clave) ? memoria[clave] : null),
            set: (clave, valor) => { memoria[clave] = String(valor); },
            remove: clave => { delete memoria[clave]; }
        };
    }
}

const almacenamiento = crearAlmacenamiento();

/**
 * Carga los datos de trabajo.
 * Si el almacenamiento local está corrupto o incompleto, se reparte con el
 * caso base: un dato inválido no debe impedir que la aplicación arranque.
 */
function loadData() {
    const base = {
        accounts: DEFAULT_ACCOUNTS.map(acc => normalizarCuenta(acc, acc)),
        grupos: GRUPOS_BASE.map(g => Object.assign({}, g)),
        params: JSON.parse(JSON.stringify(DEFAULT_PARAMS))
    };

    const saved = almacenamiento.get(CLAVE_DATOS);
    if (!saved) return base;

    let parsed;
    try {
        parsed = JSON.parse(saved);
    } catch (e) {
        console.warn('Los datos guardados no son un JSON válido; se carga el caso base.', e);
        return base;
    }
    if (!parsed || !Array.isArray(parsed.accounts) || !parsed.params) {
        console.warn('Los datos guardados están incompletos; se carga el caso base.');
        return base;
    }

    // Cuentas: se conserva lo guardado —incluidas las cuentas agregadas por
    // el usuario— y se completan los campos ausentes con el caso base.
    parsed.accounts = parsed.accounts.map(acc => {
        const ref = base.accounts.find(a => a.id === acc.id) || null;
        const completa = normalizarCuenta(acc, ref);
        ['saldo_2023', 'saldo_2024', 'debe_2025', 'haber_2025'].forEach(k => {
            if (typeof completa[k] === 'string') completa[k] = parseNumero(completa[k]).valor;
        });
        return completa;
    });

    // Grupos: lo guardado prima; la base cubre lo que falte.
    parsed.grupos = fusionarGrupos(base.grupos, parsed.grupos);

    // Parámetros: lo guardado prima; el caso base cubre lo que falte.
    parsed.params = Object.assign({}, base.params, parsed.params);
    parsed.params.productos = Object.assign({}, base.params.productos, parsed.params.productos || {});
    parsed.params.referencias = Object.assign({}, base.params.referencias, parsed.params.referencias || {});

    return parsed;
}

function saveData(data) {
    almacenamiento.set(CLAVE_DATOS, JSON.stringify(data));
}

function resetData() {
    almacenamiento.remove(CLAVE_DATOS);
    return loadData();
}
