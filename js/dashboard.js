/* ============================================================================
   dashboard.js — Módulo 9: tablero de gráficos
   ----------------------------------------------------------------------------
   El tablero no calcula nada: toma las cifras que produce el motor y las
   dibuja. Cada gráfico se arma en el momento en que se abre el módulo, de
   modo que si el profesor edita una cuenta en la captura y guarda, el
   tablero sale con las cifras nuevas.

   Las series se eligen por lo que el caso permite comparar de verdad: los
   tres años del balance, los dos ejercicios de resultados y de flujo, y la
   referencia de industria de las razones.
   ========================================================================== */

/* ── Utilidades de presentación ──────────────────────────────────────────── */

/**
 * Variación relativa entre dos cifras, en puntos porcentuales.
 * null cuando la base es cero: no hay porcentaje que calcular.
 */
function variacionTablero(actual, anterior) {
    if (!esNumero(actual) || !esNumero(anterior) || anterior === 0) return null;
    return ((actual - anterior) / Math.abs(anterior)) * 100;
}

/** Pasa una fracción (0.0903) a puntos porcentuales (9.03). */
function puntosTablero(valor) {
    return esNumero(valor) ? valor * 100 : null;
}

/**
 * Indicador de variación con su color.
 * `mejorSiSube` dice qué dirección es buena: en las ventas subir es bien;
 * en el costo de ventas, subir es mal.
 */
function chipVariacion(actual, anterior, mejorSiSube) {
    const variacion = variacionTablero(actual, anterior);
    if (variacion === null) {
        return `<span class="chip chip--neutro">sin base comparable</span>`;
    }
    const sube = variacion > 0;
    const clase = (sube === mejorSiSube) ? 'chip--favorable' : 'chip--desfavorable';
    const flecha = Math.abs(variacion) < 0.005 ? '—' : (sube ? '▲' : '▼');
    return `<span class="chip ${clase}">${flecha} ${fmtPct(Math.abs(variacion))}</span>`;
}

/**
 * Tarjeta de indicador: la cifra principal, su variación y una segunda
 * lectura de contexto.
 */
function tarjetaIndicador(etiqueta, valor, chips, nota) {
    return `
        <div class="kpi">
            <p class="kpi__etiqueta">${esc(etiqueta)}</p>
            <p class="kpi__valor">${valor}</p>
            <p class="kpi__meta">${chips}${nota ? ` <span class="kpi__nota">${nota}</span>` : ''}</p>
        </div>
    `;
}

/** Tarjeta con un gráfico: título, lectura y lienzo. */
function tarjetaGrafico(titulo, lectura, idContenedor, extra = '') {
    return `
        <section class="card chart-card">
            <header class="chart-card__head">
                <h3>${esc(titulo)}</h3>
                ${extra}
            </header>
            ${lectura ? `<p class="chart-card__lectura">${lectura}</p>` : ''}
            <div id="${idContenedor}" class="canvas-container"></div>
        </section>
    `;
}

/* ── Datos del tablero ───────────────────────────────────────────────────── */

/**
 * Cifras del tablero, calculadas por el motor en el momento de abrirlo.
 */
function datosTablero() {
    const accounts = appData.accounts;
    const params = appData.params;

    const inc = {
        2024: calcIncomeStatement(accounts, params, 2024),
        2025: calcIncomeStatement(accounts, params, 2025)
    };
    const bal = {
        2023: calcBalance(accounts, params, 2023),
        2024: calcBalance(accounts, params, 2024),
        2025: calcBalance(accounts, params, 2025)
    };
    const flujo = calcCashFlow(accounts, params);
    const ratios = calcRatios(accounts, params);
    const dupont = calcDuPont(accounts, params);

    return {
        inc, bal, flujo, ratios, dupont,
        anios: [2023, 2024, 2025],
        validacion: validate(accounts, params)
    };
}

/* ── Cascadas ────────────────────────────────────────────────────────────── */

/**
 * Cascada del estado de resultados de 2025: de las ventas netas a la
 * utilidad neta, paso a paso.
 */
function cascadaResultados(inc) {
    const otros = inc.ingresosFinancieros - inc.intereses - inc.perdidasExtra;
    return [
        { etiqueta: 'Ventas netas', valor: inc.ventasNetas, tipo: 'total' },
        { etiqueta: 'Costo de ventas', valor: -inc.costoVentas, tipo: 'disminucion' },
        { etiqueta: 'Utilidad bruta', valor: inc.utilidadBruta, tipo: 'total' },
        { etiqueta: 'Gastos de operación', valor: -inc.gastosOperativos, tipo: 'disminucion' },
        { etiqueta: 'UAII', valor: inc.uaii, tipo: 'total' },
        { etiqueta: 'Otros netos', valor: otros, tipo: otros >= 0 ? 'aumento' : 'disminucion' },
        { etiqueta: 'Utilidad antes de imp.', valor: inc.uai, tipo: 'total' },
        { etiqueta: 'ISR', valor: -inc.isr, tipo: 'disminucion' },
        { etiqueta: 'Utilidad neta', valor: inc.utilidadNeta, tipo: 'total' }
    ];
}

/**
 * Puente del ROE: cuánto aporta cada factor de Du Pont a la variación
 * entre 2024 y 2025, en puntos porcentuales.
 */
function cascadaDuPont(dupont) {
    const roe24 = dupont[2024].roe;
    const roe25 = dupont[2025].roe;
    const aportes = dupont.aportes;

    const paso = (valor) => ({
        etiqueta: '',
        valor: esNumero(valor) ? valor * 100 : 0,
        tipo: esNumero(valor) && valor < 0 ? 'disminucion' : 'aumento'
    });

    const margen = paso(aportes.margen);
    const rotacion = paso(aportes.rotacion);
    const apalancamiento = paso(aportes.apalancamiento);

    return [
        { etiqueta: 'ROE 2024', valor: esNumero(roe24) ? roe24 * 100 : 0, tipo: 'total' },
        { etiqueta: 'Margen', valor: margen.valor, tipo: margen.tipo },
        { etiqueta: 'Rotación', valor: rotacion.valor, tipo: rotacion.tipo },
        { etiqueta: 'Apalancamiento', valor: apalancamiento.valor, tipo: apalancamiento.tipo },
        { etiqueta: 'ROE 2025', valor: esNumero(roe25) ? roe25 * 100 : 0, tipo: 'total' }
    ];
}

/**
 * Conciliación de caja de 2025: de la caja de apertura a la de cierre.
 */
function cascadaCaja(flujo) {
    const f = flujo[2025];
    return [
        { etiqueta: 'Caja inicial', valor: f.cajaInicio, tipo: 'total' },
        { etiqueta: 'Operación', valor: f.op.operacion, tipo: f.op.operacion >= 0 ? 'aumento' : 'disminucion' },
        { etiqueta: 'Inversión', valor: f.inv.inversion, tipo: f.inv.inversion >= 0 ? 'aumento' : 'disminucion' },
        { etiqueta: 'Financiamiento', valor: f.fin.financiamiento, tipo: f.fin.financiamiento >= 0 ? 'aumento' : 'disminucion' },
        { etiqueta: 'Caja final', valor: f.cajaFin, tipo: 'total' }
    ];
}

/* ── Módulo ──────────────────────────────────────────────────────────────── */

/**
 * Módulo 9: tablero de gráficos.
 */
function renderDashboard(container) {
    const d = datosTablero();
    const { inc, bal, flujo, ratios, dupont } = d;

    const div = createModuleHeader('9. Tablero de gráficos');
    container.appendChild(div);

    const intro = document.createElement('p');
    intro.className = 'nota-formato';
    intro.innerHTML = `Todos los gráficos se calculan con el <strong>motor</strong> en el momento de abrir este
        módulo: si se edita una cuenta en <strong>Captura</strong> y se guarda, el tablero sale con las cifras nuevas.
        Pasa el puntero sobre un gráfico para ver sus valores exactos.`;
    div.appendChild(intro);

    // ── Indicadores ───────────────────────────────────────────────────────
    const roe24 = ratios[2024].roe;
    const roe25 = ratios[2025].roe;
    const capitalTrabajo = bal[2025].activoCirculante - bal[2025].pasivoCirculante;
    const capitalTrabajo24 = bal[2024].activoCirculante - bal[2024].pasivoCirculante;
    const estadoRoe = getStatus(roe25.value, roe24.ref, roe25.favorable, roe25.motivo);

    const indicadores = document.createElement('div');
    indicadores.className = 'kpi-strip';
    indicadores.innerHTML = [
        tarjetaIndicador(
            'Ventas netas · 2025',
            fmtMoney(inc[2025].ventasNetas),
            chipVariacion(inc[2025].ventasNetas, inc[2024].ventasNetas, true),
            `contra ${fmtMoney(inc[2024].ventasNetas)} de 2024`
        ),
        tarjetaIndicador(
            'Utilidad neta · 2025',
            fmtMoney(inc[2025].utilidadNeta),
            chipVariacion(inc[2025].utilidadNeta, inc[2024].utilidadNeta, true),
            `margen ${fmtPct(ratios[2025].margenUtilidad.value * 100)}`
        ),
        tarjetaIndicador(
            'Total activos · 2025',
            fmtMoney(bal[2025].totalActivos),
            chipVariacion(bal[2025].totalActivos, bal[2024].totalActivos, true),
            `ROA ${fmtPct(ratios[2025].roa.value * 100)}`
        ),
        tarjetaIndicador(
            'Capital de trabajo · 2025',
            fmtMoney(capitalTrabajo),
            chipVariacion(capitalTrabajo, capitalTrabajo24, true),
            `razón circulante ${fmtRatio(ratios[2025].razonCirculante.value)}`
        ),
        tarjetaIndicador(
            'ROE · 2025',
            fmtPct(roe25.value * 100),
            `<span class="status-dot ${estadoRoe.class}"></span>${estadoRoe.text}`,
            `industria ${fmtPct(roe24.ref * 100)}`
        ),
        tarjetaIndicador(
            'Flujo de operación · 2025',
            fmtMoney(flujo[2025].op.operacion),
            chipVariacion(flujo[2025].op.operacion, flujo[2024].op.operacion, true),
            `flujo libre ${fmtMoney(flujo[2025].flujoLibre)}`
        )
    ].join('');
    div.appendChild(indicadores);

    // ── Rentabilidad ──────────────────────────────────────────────────────
    const seccionRentabilidad = document.createElement('section');
    seccionRentabilidad.className = 'tablero-seccion';
    seccionRentabilidad.innerHTML = `
        <h3>Rentabilidad</h3>
        <p class="nota-formato">De dónde sale la utilidad y qué la mueve: la cascada del estado de resultados
            y el puente del ROE, que reparte la variación entre los tres factores de Du Pont.</p>
        <div class="grid-1">
            ${tarjetaGrafico(
                'Estado de resultados 2025, de las ventas a la utilidad',
                `Las ventas netas de ${fmtMoney(inc[2025].ventasNetas)} dejan ${fmtMoney(inc[2025].utilidadNeta)}
                 de utilidad neta: el costo de ventas se lleva ${fmtMoney(inc[2025].costoVentas)} y los gastos
                 de operación, ${fmtMoney(inc[2025].gastosOperativos)}.`,
                'chart-cascada-resultados',
                `<span class="chart-card__tag">USD</span>`
            )}
        </div>
        <div class="grid-1">
            ${tarjetaGrafico(
                'Puente del ROE, 2024 → 2025',
                `El ROE pasa de ${fmtPct(roe24.value * 100)} a ${fmtPct(roe25.value * 100)}:
                 ${fmtPuntos(dupont.aportes.margen)} p.p. vienen del margen,
                 ${fmtPuntos(dupont.aportes.rotacion)} p.p. de la rotación de activos y
                 ${fmtPuntos(dupont.aportes.apalancamiento)} p.p. del apalancamiento.`,
                'chart-cascada-dupont',
                `<span class="chart-card__tag">p.p.</span>`
            )}
        </div>
    `;
    div.appendChild(seccionRentabilidad);

    // ── Balance ───────────────────────────────────────────────────────────
    const seccionBalance = document.createElement('section');
    seccionBalance.className = 'tablero-seccion';
    seccionBalance.innerHTML = `
        <h3>Balance</h3>
        <p class="nota-formato">Los tres años que el caso permite comparar y la composición de cada lado
            del balance: qué se financió con deuda y qué con capital propio.</p>
        <div class="grid-2">
            ${tarjetaGrafico(
                'Activos, pasivos y capital, 2023 → 2025',
                `El activo total pasa de ${fmtMoney(bal[2023].totalActivos)} a ${fmtMoney(bal[2025].totalActivos)}:
                 el capital contable financia el ${fmtPct((bal[2025].capitalContable / bal[2025].totalActivos) * 100)}
                 del activo y los pasivos, el ${fmtPct((bal[2025].totalPasivos / bal[2025].totalActivos) * 100)}.`,
                'chart-balance-linea',
                `<span class="chart-card__tag">USD</span>`
            )}
            ${tarjetaGrafico(
                'Composición del activo · 2025',
                `Del activo total, ${fmtPct((bal[2025].activoCirculante / bal[2025].totalActivos) * 100)} es circulante.`,
                'chart-activo-anillo'
            )}
            ${tarjetaGrafico(
                'Composición del pasivo y el capital · 2025',
                `El pasivo circulante son ${fmtMoney(bal[2025].pasivoCirculante)} de los
                 ${fmtMoney(bal[2025].totalPasivosCapital)} de financiación total.`,
                'chart-pasivo-anillo'
            )}
            ${tarjetaGrafico(
                'Estructura financiera, % del activo',
                `Comparar 2024 y 2025 sobre el total de activos de cada año: así se ve si la
                 estructura cambió sin que la cifra absoluta lo oculte.`,
                'chart-estructura-barra',
                `<span class="chart-card__tag">% del activo</span>`
            )}
        </div>
    `;
    div.appendChild(seccionBalance);

    // ── Razones ───────────────────────────────────────────────────────────
    const seccionRazones = document.createElement('section');
    seccionRazones.className = 'tablero-seccion';

    const razonesPct = ['margenUtilidad', 'roa', 'roe', 'deudasActivos'];
    const razonesVeces = ['razonCirculante', 'razonRapida', 'rotacionCxc', 'rotacionInventario'];

    const nombreRazon = (clave) => {
        const def = RATIO_DEFS.find(d => d.key === clave);
        return def ? def.nombre : clave;
    };

    const semaforoRazon = (clave) => {
        const estado = getStatus(ratios[2025][clave].value, ratios[2024][clave].ref,
            ratios[2025][clave].favorable, ratios[2025][clave].motivo);
        return `<span class="status-dot ${estado.class}" title="${esc(estado.text)}"></span>`;
    };

    seccionRazones.innerHTML = `
        <h3>Razones financieras contra la referencia de industria</h3>
        <p class="nota-formato">Cada razón, medida en los dos ejercicios y comparada con la referencia de
            industria. El punto de color al lado del nombre es el semáforo de 2025: favorable, desfavorable
            o sin datos.</p>
        <div class="grid-2">
            ${tarjetaGrafico(
                'Rentabilidad y apalancamiento',
                `Margen, ROA y ROE miden la rentabilidad; las deudas sobre activos miden el peso de la
                 deuda. ${razonesPct.map(semaforoRazon).join(' ')}`,
                'chart-razones-pct',
                `<span class="chart-card__tag">%</span>`
            )}
            ${tarjetaGrafico(
                'Liquidez y rotación',
                `Razón circulante y razón rápida miden la liquidez; las rotaciones, la velocidad con que
                 se convierten los activos en ventas. ${razonesVeces.map(semaforoRazon).join(' ')}`,
                'chart-razones-veces',
                `<span class="chart-card__tag">×</span>`
            )}
        </div>
    `;
    div.appendChild(seccionRazones);

    // ── Flujo de efectivo ─────────────────────────────────────────────────
    const seccionFlujo = document.createElement('section');
    seccionFlujo.className = 'tablero-seccion';
    seccionFlujo.innerHTML = `
        <h3>Flujo de efectivo</h3>
        <p class="nota-formato">De dónde salió —y a dónde fue— el efectivo de 2025. La cascada de caja
            concilia el saldo inicial con el final: la diferencia es la caja que el balance dice.</p>
        <div class="grid-2">
            ${tarjetaGrafico(
                'Flujo por actividad, 2024 y 2025',
                `En 2025 la operación genera ${fmtMoney(flujo[2025].op.operacion)}, la inversión absorbe
                 ${fmtMoney(Math.abs(flujo[2025].inv.inversion))} y el financiamiento
                 ${flujo[2025].fin.financiamiento >= 0 ? 'aporta' : 'exige'}
                 ${fmtMoney(Math.abs(flujo[2025].fin.financiamiento))}.`,
                'chart-flujo-barra',
                `<span class="chart-card__tag">USD</span>`
            )}
            ${tarjetaGrafico(
                'Conciliación de caja · 2025',
                `De ${fmtMoney(flujo[2025].cajaInicio)} a ${fmtMoney(flujo[2025].cajaFin)}:
                 la caja ${flujo[2025].variacion >= 0 ? 'creció' : 'bajó'}
                 ${fmtMoney(Math.abs(flujo[2025].variacion))}.`,
                'chart-caja-cascada',
                `<span class="chart-card__tag">USD</span>`
            )}
        </div>
    `;
    div.appendChild(seccionFlujo);

    // ── Dibujo ────────────────────────────────────────────────────────────
    // Los lienzos se miden contra su contenedor: hay que esperar a que el
    // módulo esté en la pantalla para que el ancho sea el real.
    setTimeout(() => {
        dibujarGraficosTablero(d);
    }, 0);
}

/**
 * Dibuja los gráficos del tablero con las cifras ya calculadas.
 */
function dibujarGraficosTablero(d) {
    const { inc, bal, flujo, ratios, dupont } = d;

    // Cascada del estado de resultados
    createWaterfallChart('chart-cascada-resultados', cascadaResultados(inc[2025]), {
        formato: 'dinero',
        yLabel: 'USD',
        alto: 340,
        descripcion: 'Cascada del estado de resultados de 2025, de las ventas netas a la utilidad neta.'
    });

    // Puente del ROE
    createWaterfallChart('chart-cascada-dupont', cascadaDuPont(dupont), {
        formato: 'puntos',
        yLabel: 'Puntos porcentuales',
        alto: 340,
        descripcion: 'Puente del ROE entre 2024 y 2025: el aporte del margen, la rotación y el apalancamiento.'
    });

    // Balance: tres años
    createLineChart('chart-balance-linea',
        ['2023', '2024', '2025'],
        [
            {
                nombre: 'Total activos',
                valores: [bal[2023].totalActivos, bal[2024].totalActivos, bal[2025].totalActivos]
            },
            {
                nombre: 'Total pasivos',
                valores: [bal[2023].totalPasivos, bal[2024].totalPasivos, bal[2025].totalPasivos]
            },
            {
                nombre: 'Capital contable',
                valores: [bal[2023].capitalContable, bal[2024].capitalContable, bal[2025].capitalContable]
            }
        ],
        {
            formato: 'dinero',
            yLabel: 'USD',
            alto: 320,
            descripcion: 'Evolución del activo total, el pasivo total y el capital contable entre 2023 y 2025.'
        }
    );

    // Anillo del activo
    createDonutChart('chart-activo-anillo', [
        { etiqueta: 'Activo circulante', valor: bal[2025].activoCirculante },
        { etiqueta: 'Activo fijo neto', valor: bal[2025].activoFijoNeto },
        { etiqueta: 'Otros activos netos', valor: bal[2025].otrosActivosNetos }
    ], {
        total: bal[2025].totalActivos,
        formato: 'dinero',
        centroEtiqueta: 'Activo total',
        descripcion: 'Composición del activo total de 2025: circulante, fijo neto y otros activos.'
    });

    // Anillo del pasivo y capital
    createDonutChart('chart-pasivo-anillo', [
        { etiqueta: 'Pasivo circulante', valor: bal[2025].pasivoCirculante },
        { etiqueta: 'Pasivo a largo plazo', valor: bal[2025].pasivoLargoPlazo },
        { etiqueta: 'Capital contable', valor: bal[2025].capitalContable }
    ], {
        total: bal[2025].totalPasivosCapital,
        formato: 'dinero',
        centroEtiqueta: 'Pasivo + capital',
        descripcion: 'Composición de la financiación de 2025: pasivo circulante, pasivo a largo plazo y capital.'
    });

    // Estructura financiera: 2024 contra 2025
    createGroupedBarChart('chart-estructura-barra',
        ['Pasivo circulante', 'Pasivo a largo plazo', 'Capital contable'],
        [
            {
                nombre: '2024',
                valores: [
                    (bal[2024].pasivoCirculante / bal[2024].totalActivos) * 100,
                    (bal[2024].pasivoLargoPlazo / bal[2024].totalActivos) * 100,
                    (bal[2024].capitalContable / bal[2024].totalActivos) * 100
                ]
            },
            {
                nombre: '2025',
                valores: [
                    (bal[2025].pasivoCirculante / bal[2025].totalActivos) * 100,
                    (bal[2025].pasivoLargoPlazo / bal[2025].totalActivos) * 100,
                    (bal[2025].capitalContable / bal[2025].totalActivos) * 100
                ]
            }
        ],
        {
            formato: 'pct',
            yLabel: '% del activo total',
            yDecimals: 0,
            alto: 320,
            descripcion: 'Estructura financiera de 2024 y 2025, en porcentaje del total de activos.'
        }
    );

    // Razones porcentuales
    const pctDef = [
        { clave: 'margenUtilidad', nombre: 'Margen de utilidad' },
        { clave: 'roa', nombre: 'ROA' },
        { clave: 'roe', nombre: 'ROE' },
        { clave: 'deudasActivos', nombre: 'Deudas / activos' }
    ];
    createGroupedBarChart('chart-razones-pct',
        pctDef.map(r => r.nombre),
        [
            { nombre: '2024', valores: pctDef.map(r => puntosTablero(ratios[2024][r.clave].value)) },
            { nombre: '2025', valores: pctDef.map(r => puntosTablero(ratios[2025][r.clave].value)) },
            { nombre: 'Industria', valores: pctDef.map(r => puntosTablero(ratios[2024][r.clave].ref)) }
        ],
        {
            formato: 'pct',
            yLabel: '%',
            yDecimals: 0,
            alto: 320,
            descripcion: 'Margen, ROA, ROE y deudas sobre activos de 2024 y 2025 frente a la referencia de industria.'
        }
    );

    // Razones en veces
    const vecesDef = [
        { clave: 'razonCirculante', nombre: 'Razón circulante' },
        { clave: 'razonRapida', nombre: 'Razón rápida' },
        { clave: 'rotacionCxc', nombre: 'Rotación de CxC' },
        { clave: 'rotacionInventario', nombre: 'Rotación de inventario' }
    ];
    createGroupedBarChart('chart-razones-veces',
        vecesDef.map(r => r.nombre),
        [
            { nombre: '2024', valores: vecesDef.map(r => ratios[2024][r.clave].value) },
            { nombre: '2025', valores: vecesDef.map(r => ratios[2025][r.clave].value) },
            { nombre: 'Industria', valores: vecesDef.map(r => ratios[2024][r.clave].ref) }
        ],
        {
            formato: 'ratio',
            yLabel: 'Veces',
            yDecimals: 1,
            alto: 320,
            descripcion: 'Razón circulante, razón rápida y rotaciones de 2024 y 2025 frente a la industria.'
        }
    );

    // Flujo por actividad
    createGroupedBarChart('chart-flujo-barra',
        ['Operación', 'Inversión', 'Financiamiento', 'Flujo libre'],
        [
            {
                nombre: '2024',
                valores: [
                    flujo[2024].op.operacion,
                    flujo[2024].inv.inversion,
                    flujo[2024].fin.financiamiento,
                    flujo[2024].flujoLibre
                ]
            },
            {
                nombre: '2025',
                valores: [
                    flujo[2025].op.operacion,
                    flujo[2025].inv.inversion,
                    flujo[2025].fin.financiamiento,
                    flujo[2025].flujoLibre
                ]
            }
        ],
        {
            formato: 'dinero',
            yLabel: 'USD',
            alto: 320,
            descripcion: 'Flujo de operación, inversión, financiamiento y flujo libre de 2024 y 2025.'
        }
    );

    // Conciliación de caja
    createWaterfallChart('chart-caja-cascada', cascadaCaja(flujo), {
        formato: 'dinero',
        yLabel: 'USD',
        alto: 340,
        descripcion: 'Conciliación de la caja de 2025: saldo inicial, operación, inversión, financiamiento y saldo final.'
    });
}
