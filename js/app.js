let appData = loadData();
let currentModule = 'capture';

// Estado del filtro del módulo 5. Vive fuera del render porque
// loadModule() reconstruye el DOM en cada clic del menú.
let ratioFilter = { categoria: 'todas', estado: 'todas' };

// Consigna seleccionada en el módulo 8 (preguntas de análisis).
let preguntaSeleccionada = 'todas';

// Presentación del balance (módulo 3): una tabla comparativa con una columna
// por año, o un balance independiente por cada año.
let balanceVista = 'comparativo';

// Avisos de la última captura (parámetros rechazados o importes inválidos).
let captureWarnings = [];

/**
 * Último cambio aplicado en la captura y lista completa de cambios.
 * El motor los usa para proponer la contrapartida que cierra el descuadre.
 */
let ultimaEdicion = null;
let ultimosCambios = [];

/**
 * Escapa texto antes de insertarlo en HTML.
 * Los nombres de cuenta provienen del CSV y pueden traer comillas o ángulos.
 */
function esc(texto) {
    return String(texto === null || texto === undefined ? '' : texto)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * Campo de captura de un importe.
 * El valor se muestra en formato Panamá (coma de millares, punto decimal,
 * dos decimales) pero el dato persistido sigue siendo el número sin
 * separadores: el formato es sólo visual.
 */
function campoImporte(atributos, valor, etiqueta) {
    return `<input type="text" class="input-money" inputmode="decimal" autocomplete="off"
        ${atributos} value="${esc(formatearImporte(valor))}"
        aria-label="${esc(etiqueta)}" spellcheck="false">`;
}

/**
 * Campo de parámetro. A diferencia del importe de una cuenta, los
 * parámetros admiten decimales variables (por eso el ISR muestra 25.00 y
 * las unidades 1,160,000 sin decimales).
 */
function campoParametro(id, valor, decimales, etiqueta) {
    // Coerción: datos guardados por versiones anteriores podían traer el
    // precio de mercado como texto.
    const numero = typeof valor === 'string' ? aNumero(valor, null) : valor;
    const contenido = (numero === null || numero === undefined) ? '' : fmtNumero(numero, decimales);
    return `<input type="text" class="input-money" inputmode="decimal" autocomplete="off"
        id="${id}" value="${esc(contenido)}"
        aria-label="${esc(etiqueta)}" spellcheck="false">`;
}

// Formateadores de razones.
// Un valor no calculable es null: `null * 100` en JavaScript devuelve 0,
// por lo que hay que comprobarlo antes de escalar a porcentaje.
const fmtPctRazon = v => esNumero(v) ? fmtPct(v * 100) : TEXTO_SIN_DATOS;
const fmtRatioRazon = v => esNumero(v) ? fmtRatio(v) : TEXTO_SIN_DATOS;
const fmtDaysRazon = v => esNumero(v) ? fmtDays(v) : TEXTO_SIN_DATOS;

// Registro de las 13 razones: clave del motor, nombre visible y formato.
const RATIO_DEFS = [
    { key: 'margenUtilidad', nombre: 'Margen de utilidad', fmt: fmtPctRazon },
    { key: 'roa', nombre: 'ROA', fmt: fmtPctRazon },
    { key: 'roe', nombre: 'ROE', fmt: fmtPctRazon },
    { key: 'rotacionCxc', nombre: 'Rotación de CxC', fmt: fmtRatioRazon },
    { key: 'ppc', nombre: 'Periodo promedio de cobranza', fmt: fmtDaysRazon },
    { key: 'rotacionInventario', nombre: 'Rotación de inventario', fmt: fmtRatioRazon },
    { key: 'rotacionActivosFijos', nombre: 'Rotación de activos fijos', fmt: fmtRatioRazon },
    { key: 'rotacionActivosTotales', nombre: 'Rotación de activos totales', fmt: fmtRatioRazon },
    { key: 'razonCirculante', nombre: 'Razón circulante', fmt: fmtRatioRazon },
    { key: 'razonRapida', nombre: 'Razón rápida', fmt: fmtRatioRazon },
    { key: 'deudasActivos', nombre: 'Deudas a activos totales', fmt: fmtPctRazon },
    { key: 'rotacionInteresGanado', nombre: 'Rotación del interés ganado', fmt: fmtRatioRazon },
    { key: 'coberturaCargosFijos', nombre: 'Cobertura de cargos fijos', fmt: fmtRatioRazon }
];

// Categoría contable a la que pertenece una razón.
function categoriaDe(key) {
    return CATEGORIAS_RAZONES.find(c => c.razones.includes(key));
}

// Semáforo de una razón para el año indicado, contra la referencia de industria.
function estadoRazon(def, ratios, year) {
    const r = ratios[year][def.key];
    return getStatus(r.value, ratios[2024][def.key].ref, r.favorable, r.motivo);
}

function init() {
    renderMenu();
    loadModule('capture');
}

function renderMenu() {
    document.querySelectorAll('#main-menu button').forEach(btn => {
        btn.addEventListener('click', () => {
            loadModule(btn.dataset.module);
        });
    });
}

function loadModule(moduleName) {
    // Si se sale de la captura con cambios sin guardar, se ofrece guardarlos:
    // de lo contrario el trabajo se perdería al reconstruir el módulo.
    if (currentModule === 'capture' && moduleName !== 'capture' && hayCambiosSinGuardar()) {
        const guardar = confirm(
            'Hay cambios sin guardar en la captura. Si sales del módulo ahora se perderán.\n\n' +
            '¿Guardar los cambios antes de continuar?'
        );
        if (guardar && !saveCaptureData()) return;   // no se pudo guardar: se queda en la captura
    }

    currentModule = moduleName;
    document.querySelectorAll('#main-menu button').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.module === moduleName);
    });

    const app = document.getElementById('app');
    app.innerHTML = '';

    switch (moduleName) {
        case 'capture': renderCapture(app); break;
        case 'income': renderIncomeStatement(app); break;
        case 'balance': renderBalance(app); break;
        case 'cashflow': renderCashFlow(app); break;
        case 'ratios': renderRatios(app); break;
        case 'analysis': renderAnalysis(app); break;
        case 'indicators': renderIndicators(app); break;
        case 'questions': renderQuestions(app); break;
    }

    // El módulo de captura ya muestra las alertas completas: en los demás
    // se muestra una barra resumen para que el descuadre no pase inadvertido
    // al mirar el balance, el flujo o las razones.
    if (moduleName !== 'capture') renderBannerDescuadre(app);
}

/**
 * ¿Hay cambios sin guardar en el formulario de captura?
 * Compara cada campo con el valor guardado, incluidos los parámetros.
 */
function hayCambiosSinGuardar() {
    const campos = document.querySelectorAll('#accounts-body input');
    for (const input of campos) {
        const id = parseInt(input.dataset.id, 10);
        const year = parseInt(input.dataset.year, 10);
        const side = input.dataset.side;
        const acc = appData.accounts.find(a => a.id === id);
        if (!acc) continue;
        const parsed = parseNumero(input.value);
        // Un importe ilegible es, en sí mismo, un cambio pendiente.
        if (!parsed.valido) return true;
        const guardado = year === 2023 ? acc.saldo_2023
            : year === 2024 ? acc.saldo_2024
            : side === 'debe' ? acc.debe_2025 : acc.haber_2025;
        const valorGuardado = (guardado === null || guardado === undefined) ? 0 : guardado;
        const valorNuevo = parsed.valor === null ? 0 : parsed.valor;
        if (Math.abs(valorNuevo - valorGuardado) > 0.005) return true;
    }

    // Parámetros: cualquier diferencia con lo guardado cuenta como cambio.
    // El getter devuelve el valor tal como se muestra en el campo (el ISR
    // se captura en porcentaje y no como fracción).
    const params = [
        ['param-acciones', () => aNumero(appData.params.acciones, 0)],
        ['param-dias', () => aNumero(appData.params.dias_comerciales, 0)],
        ['param-valor-nominal', () => aNumero(appData.params.valor_nominal, 0)],
        ['param-isr', () => aNumero(appData.params.isr, 0) * 100],
        ['param-garrafones-u', () => aNumero(appData.params.productos.garrafones.unidades, 0)],
        ['param-garrafones-p', () => aNumero(appData.params.productos.garrafones.precio, 0)],
        ['param-cubetas-u', () => aNumero(appData.params.productos.cubetas.unidades, 0)],
        ['param-cubetas-p', () => aNumero(appData.params.productos.cubetas.precio, 0)],
        ['param-precio-2024', () => aNumero(appData.params.precio_mercado_2024, null)],
        ['param-precio-2025', () => aNumero(appData.params.precio_mercado_2025, null)]
    ];
    for (const [id, guardado] of params) {
        const el = document.getElementById(id);
        if (!el) continue;
        const parsed = parseNumero(el.value);
        if (!parsed.valido) return true;                 // algo ilegible sin guardar
        const valorGuardado = guardado();
        const valorNuevo = parsed.valor;
        if (valorGuardado === null || valorNuevo === null) {
            if (valorGuardado !== valorNuevo) return true;
            continue;
        }
        if (Math.abs(valorNuevo - valorGuardado) > 0.005) return true;
    }
    return false;
}

/**
 * Barra de descuadre sobre el módulo activo.
 * Resume los controles que no cuadran y lleva al módulo de captura.
 */
function renderBannerDescuadre(container) {
    const validation = validate(appData.accounts, appData.params);
    const problemas = validation.alerts.filter(a => a.type !== 'success');
    if (problemas.length === 0) return;

    const peligro = problemas.filter(a => a.type === 'danger');
    const bar = document.createElement('div');
    bar.className = `banner-descuadre banner-descuadre--${peligro.length > 0 ? 'danger' : 'warning'}`;
    bar.innerHTML = `
        <span class="banner-descuadre__icono">${peligro.length > 0 ? '✕' : '⚠'}</span>
        <span class="banner-descuadre__texto">
            <strong>${problemas.length === 1 ? '1 control no cuadra' : `${problemas.length} controles no cuadran`}:</strong>
            ${problemas.map(a => esc(a.message)).join(' · ')}
        </span>
        <button type="button" class="btn btn-secondary banner-descuadre__accion">Ir a la captura</button>
    `;
    bar.querySelector('.banner-descuadre__accion').addEventListener('click', () => loadModule('capture'));
    container.insertBefore(bar, container.firstChild);
}

function createModuleHeader(title) {
    const div = document.createElement('div');
    div.className = 'module';
    div.innerHTML = `<h2>${title}</h2>`;
    return div;
}

function renderAlerts(container, validation) {
    validation.alerts.forEach(alert => {
        const div = document.createElement('div');
        div.className = `alert alert-${alert.type}`;
        div.innerHTML = `<span>${alert.type === 'success' ? '✓' : alert.type === 'danger' ? '✕' : '⚠'}</span><span>${esc(alert.message)}</span>`;
        container.appendChild(div);
    });
}

function renderCapture(container) {
    const validation = validate(appData.accounts, appData.params);
    const div = createModuleHeader('1. Captura y validación de datos');
    container.appendChild(div);

    renderAlerts(div, validation);

    // Avisos de la captura anterior (parámetros rechazados, etc.).
    captureWarnings.forEach(mensaje => {
        const alerta = document.createElement('div');
        alerta.className = 'alert alert-warning';
        alerta.innerHTML = `<span>⚠</span><span>${esc(mensaje)}</span>`;
        div.appendChild(alerta);
    });

    const summary = document.createElement('div');
    summary.className = 'grid-2';
    summary.innerHTML = `
        <div class="card">
            <h3>Resumen balanza 2025</h3>
            <p><strong>Total Debe:</strong> ${fmtMoney(validation.debe2025)}</p>
            <p><strong>Total Haber:</strong> ${fmtMoney(validation.haber2025)}</p>
            <p><strong>Diferencia:</strong> ${fmtMoney(validation.balanzaDiff)}</p>
        </div>
        <div class="card">
            <h3>Resumen balance 2025</h3>
            <p><strong>Total activos:</strong> ${fmtMoney(calcBalance(appData.accounts, appData.params, 2025).totalActivos)}</p>
            <p><strong>Pasivos + capital:</strong> ${fmtMoney(calcBalance(appData.accounts, appData.params, 2025).totalPasivosCapital)}</p>
            <p><strong>Diferencia:</strong> ${fmtMoney(validation.balanceDiff)}</p>
        </div>
        <div class="card">
            <h3>Control de los balances anteriores</h3>
            <ul class="lista-control">
                ${[2024, 2023].map(anio => {
                    const d = validation['balanceDiff' + anio];
                    const t = validation.balanceTotales[anio];
                    const ok = d <= 0.005;
                    return `<li class="control control--${ok ? 'ok' : 'error'}">
                        <span class="control__icono">${ok ? '✓' : '✕'}</span>
                        <span><strong>Balance ${anio} ${ok ? 'cuadrado' : `descuadrado en ${fmtMoney(d)}`}.</strong>
                        Activos ${fmtMoney(t.activos)} ${ok ? '=' : '≠'} pasivos y capital ${fmtMoney(t.pasivosCapital)}.</span>
                    </li>`;
                }).join('')}
            </ul>
            <p class="nota-formato">Un saldo mal capturado en 2023 o 2024 descuadra ese año y arrastra el año siguiente: el saldo de cierre de 2024 es el saldo de apertura de 2025.</p>
        </div>
        <div class="card">
            <h3>Base 2023 (controles de carga del caso)</h3>
            <p><strong>Activo circulante:</strong> ${fmtMoney(validation.base2023.activoCirculante)}</p>
            <p><strong>Activos fijos netos:</strong> ${fmtMoney(validation.base2023.activoFijoNeto)}</p>
            <p><strong>Total de activos:</strong> ${fmtMoney(validation.base2023.totalActivos)}</p>
            <p><strong>Pasivos:</strong> ${fmtMoney(validation.base2023.totalPasivos)}</p>
            <p><strong>Capital contable:</strong> ${fmtMoney(validation.base2023.capitalContable)}</p>
            <p class="nota-formato">${validation.base2023.diferencias.length === 0
                ? 'La base 2023 coincide con los controles de carga del parcial.'
                : 'La base 2023 ya no coincide con los controles de carga del parcial.'}</p>
        </div>
    `;
    div.appendChild(summary);

    // ── Asistente de descuadre ──────────────────────────────────────────
    // Dice qué cuenta tocar y por cuánto para que todo vuelva a cuadrar.
    const asistente = sugerirContrapartidas(appData.accounts, appData.params, validation, ultimaEdicion);
    if (asistente.sugerencias.length > 0) {
        const box = document.createElement('div');
        box.className = 'module asistente';
        box.innerHTML = `
            <h2>Asistente de descuadre</h2>
            <p class="nota-formato">${asistente.edicion
                ? `Último cambio aplicado: <strong>${esc(asistente.edicion.cuenta || 'cuenta ' + asistente.edicion.id)}</strong> en ${asistente.edicion.year} por ${fmtMoney(Math.abs(asistente.edicion.delta))}. Estos son los movimientos que cierran el descuadre:`
                : 'No se registra un cambio concreto: se listan las diferencias pendientes y la cuenta que hay que revisar.'}</p>
            ${asistente.sugerencias.map(s => `
                <div class="card asistente-card asistente-card--${s.tipo}">
                    <h3>${esc(s.titulo)}</h3>
                    <p>${esc(s.causa)}</p>
                    ${s.pasos.length ? `
                    <div class="table-responsive"><table>
                        <thead><tr><th>Cuenta</th><th>Lado</th><th>Importe</th><th>Qué hacer</th></tr></thead>
                        <tbody>
                            ${s.pasos.map(p => `
                                <tr class="${p.estado === 'aplicado' ? 'paso-aplicado' : 'paso-pendiente'}">
                                    <td>${p.id}. ${esc(p.cuenta)}</td>
                                    <td>${p.lado}${p.year && p.year !== 2025 ? ` · ${p.year}` : ''}</td>
                                    <td>${fmtMoney(p.delta)}</td>
                                    <td>${p.estado === 'aplicado' ? '✓ Ya aplicado' : esc(p.accion)}</td>
                                </tr>`).join('')}
                        </tbody>
                    </table></div>` : ''}
                    ${s.alternativas && s.alternativas.length ? `
                    <p class="nota-formato">Alternativas válidas: ${s.alternativas.map(a => `${esc(a.cuenta)} (${a.lado}) ${fmtMoney(a.delta)}`).join(' · ')}</p>` : ''}
                </div>`).join('')}
        `;
        div.appendChild(box);
    }

    const actions = document.createElement('div');
    actions.style.marginBottom = '1rem';
    actions.innerHTML = `
        <button class="btn btn-primary" id="save-capture">Guardar cambios</button>
        <button class="btn btn-secondary" id="reset-capture">Restaurar caso base</button>
        <button class="btn btn-secondary" id="export-capture">Exportar CSV</button>
        <input type="file" id="import-capture" accept=".csv" style="display:none">
        <button class="btn btn-secondary" id="import-capture-btn">Importar CSV</button>
    `;
    div.appendChild(actions);

    const nota = document.createElement('p');
    nota.className = 'nota-formato';
    nota.innerHTML = `Los importes se muestran en <strong>formato Panamá</strong>: coma para los millares, punto para los decimales y
        <strong>dos decimales</strong> siempre (moneda ${esc(MONEDA)}). El formato es sólo visual: el valor que se guarda
        y el que usa el motor siguen siendo el número sin separadores.`;
    div.appendChild(nota);

    const tableWrapper = document.createElement('div');
    tableWrapper.className = 'table-responsive';
    tableWrapper.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>ID</th>
                    <th>Cuenta</th>
                    <th>Grupo</th>
                    <th>Saldo 2023</th>
                    <th>Saldo 2024</th>
                    <th>Debe 2025</th>
                    <th>Haber 2025</th>
                </tr>
            </thead>
            <tbody id="accounts-body"></tbody>
        </table>
    `;
    div.appendChild(tableWrapper);

    const tbody = tableWrapper.querySelector('#accounts-body');
    appData.accounts.forEach(acc => {
        const tr = document.createElement('tr');
        const etiqueta = `${acc.cuenta} — saldo 2023`;
        tr.innerHTML = `
            <td>${acc.id}</td>
            <td>${esc(acc.cuenta)}</td>
            <td>${esc(acc.grupo)}</td>
            <td>${campoImporte(`data-id="${acc.id}" data-year="2023"`, acc.saldo_2023, etiqueta)}</td>
            <td>${campoImporte(`data-id="${acc.id}" data-year="2024"`, acc.saldo_2024, `${acc.cuenta} — saldo 2024`)}</td>
            <td>${campoImporte(`data-id="${acc.id}" data-year="2025" data-side="debe"`, acc.debe_2025, `${acc.cuenta} — debe 2025`)}</td>
            <td>${campoImporte(`data-id="${acc.id}" data-year="2025" data-side="haber"`, acc.haber_2025, `${acc.cuenta} — haber 2025`)}</td>
        `;
        tbody.appendChild(tr);
    });

    const paramsDiv = document.createElement('div');
    paramsDiv.className = 'module';
    paramsDiv.innerHTML = `<h2>Parámetros del caso</h2>`;
    paramsDiv.innerHTML += `
        <div class="form-row">
            <div class="form-group"><label>Acciones comunes</label>${campoParametro('param-acciones', appData.params.acciones, 0, 'Acciones comunes')}</div>
            <div class="form-group"><label>Valor nominal</label>${campoParametro('param-valor-nominal', appData.params.valor_nominal, 2, 'Valor nominal')}</div>
            <div class="form-group"><label>ISR (%)</label>${campoParametro('param-isr', appData.params.isr * 100, 2, 'ISR porcentual')}</div>
            <div class="form-group"><label>Días comerciales</label>${campoParametro('param-dias', appData.params.dias_comerciales, 0, 'Días comerciales')}</div>
        </div>
        <h3>Productos 2025</h3>
        <div class="form-row">
            <div class="form-group"><label>Unidades garrafones</label>${campoParametro('param-garrafones-u', appData.params.productos.garrafones.unidades, 0, 'Unidades de garrafones')}</div>
            <div class="form-group"><label>Precio garrafón</label>${campoParametro('param-garrafones-p', appData.params.productos.garrafones.precio, 2, 'Precio del garrafón')}</div>
            <div class="form-group"><label>Unidades cubetas</label>${campoParametro('param-cubetas-u', appData.params.productos.cubetas.unidades, 0, 'Unidades de cubetas')}</div>
            <div class="form-group"><label>Precio cubeta</label>${campoParametro('param-cubetas-p', appData.params.productos.cubetas.precio, 2, 'Precio de la cubeta')}</div>
        </div>
        <h3>Precio de mercado por acción</h3>
        <p class="nota-formato">Opcional. Si se deja vacío, la relación P/U se presenta como «N/D · falta precio de mercado».</p>
        <div class="form-row">
            <div class="form-group"><label>Precio 2024</label>${campoParametro('param-precio-2024', appData.params.precio_mercado_2024, 2, 'Precio de mercado 2024')}</div>
            <div class="form-group"><label>Precio 2025</label>${campoParametro('param-precio-2025', appData.params.precio_mercado_2025, 2, 'Precio de mercado 2025')}</div>
        </div>
    `;
    container.appendChild(paramsDiv);

    document.getElementById('save-capture').addEventListener('click', () => {
        const guardado = saveCaptureData();
        if (guardado) loadModule('capture');
    });
    document.getElementById('reset-capture').addEventListener('click', () => {
        if (confirm('¿Restaurar el caso base? Se perderán los cambios.')) {
            appData = resetData();
            ultimaEdicion = null;
            ultimosCambios = [];
            loadModule('capture');
        }
    });
    document.getElementById('export-capture').addEventListener('click', exportCSV);
    document.getElementById('import-capture-btn').addEventListener('click', () => {
        document.getElementById('import-capture').click();
    });
    document.getElementById('import-capture').addEventListener('change', importCSV);
}

/**
 * Lee un parámetro del formulario.
 * Devuelve { valor, valido, vacio }: `valor` es null cuando el campo está
 * vacío o no se puede interpretar.
 */
function leerParametro(id) {
    const el = document.getElementById(id);
    if (!el) return { valor: null, valido: true, vacio: true };
    const parsed = parseNumero(el.value);
    if (!parsed.valido) {
        el.classList.add('input-error');
        return { valor: null, valido: false, vacio: false, motivo: parsed.motivo };
    }
    el.classList.remove('input-error');
    return { valor: parsed.valor, valido: true, vacio: parsed.valor === null };
}

/**
 * Guarda la captura.
 * Los importes se interpretan con el parser tolerante (admite coma de
 * millares, punto decimal, signo contable y símbolos de moneda). Un importe
 * ilegible aborta la captura: es preferible no guardar a guardar un valor
 * mal interpretado.
 */
function saveCaptureData() {
    const errores = [];
    const avisos = [];
    const cambios = [];

    /**
     * Valor efectivo de una cuenta tal como lo lee el motor: un campo
     * vacío equivale a cero (el motor no distingue «sin dato» de cero).
     */
    function valorEfectivo(acc, year, side) {
        if (year === 2023) return aNumero(acc.saldo_2023, 0);
        if (year === 2024) return aNumero(acc.saldo_2024, 0);
        return side === 'debe' ? aNumero(acc.debe_2025, 0) : aNumero(acc.haber_2025, 0);
    }

    document.querySelectorAll('#accounts-body input').forEach(input => {
        const id = parseInt(input.dataset.id, 10);
        const year = parseInt(input.dataset.year, 10);
        const side = input.dataset.side;
        const acc = appData.accounts.find(a => a.id === id);
        if (!acc) return;

        const parsed = parseNumero(input.value);
        if (!parsed.valido) {
            input.classList.add('input-error');
            errores.push(`Cuenta ${id} (${acc.cuenta}): ${parsed.motivo} — «${input.value}»`);
            return;
        }
        input.classList.remove('input-error');

        const anterior = valorEfectivo(acc, year, side);
        let nuevo;

        if (year === 2023 || year === 2024) {
            // Campo vacío = el caso no aporta saldo para ese año.
            // Un cero escrito explícitamente se conserva como cero.
            acc[year === 2023 ? 'saldo_2023' : 'saldo_2024'] = parsed.valor;
            nuevo = parsed.valor === null ? 0 : parsed.valor;
        } else if (year === 2025) {
            // En 2025 ambos lados son magnitudes: vacío equivale a cero.
            const valor = parsed.valor === null ? 0 : parsed.valor;
            if (side === 'debe') acc.debe_2025 = valor;
            else acc.haber_2025 = valor;
            nuevo = valor;
        }

        if (Math.abs(nuevo - anterior) > 0.005) {
            cambios.push({ id, year, lado: side || 'saldo', delta: nuevo - anterior });
        }
    });

    if (errores.length > 0) {
        alert('No se guardó la captura. Corrija los importes marcados en rojo:\n\n' + errores.join('\n'));
        return false;
    }

    const params = appData.params;

    const acciones = leerParametro('param-acciones');
    if (!acciones.valido) {
        avisos.push(`Acciones comunes: ${acciones.motivo}. Se conservó el valor anterior (${fmtNumero(params.acciones)}).`);
    } else if (acciones.vacio || acciones.valor <= 0) {
        avisos.push(`Las acciones comunes deben ser un número mayor que cero. Se conservó el valor anterior (${fmtNumero(params.acciones)}).`);
    } else {
        params.acciones = acciones.valor;
    }

    const dias = leerParametro('param-dias');
    if (!dias.valido) {
        avisos.push(`Días comerciales: ${dias.motivo}. Se conservó el valor anterior (${fmtNumero(params.dias_comerciales)}).`);
    } else if (dias.vacio || dias.valor <= 0) {
        avisos.push(`Los días comerciales deben ser un número mayor que cero. Se conservó el valor anterior (${fmtNumero(params.dias_comerciales)}).`);
    } else {
        params.dias_comerciales = dias.valor;
    }

    const isr = leerParametro('param-isr');
    if (!isr.valido || isr.vacio || isr.valor < 0 || isr.valor > 100) {
        avisos.push(`El ISR debe ser un porcentaje entre 0 y 100. Se conservó el valor anterior (${fmtNumero(params.isr * 100, 2)} %).`);
    } else {
        params.isr = isr.valor / 100;
    }

    const nominal = leerParametro('param-valor-nominal');
    if (nominal.valido && !nominal.vacio && nominal.valor > 0) params.valor_nominal = nominal.valor;

    const garU = leerParametro('param-garrafones-u');
    if (garU.valido && !garU.vacio && garU.valor >= 0) params.productos.garrafones.unidades = garU.valor;
    const garP = leerParametro('param-garrafones-p');
    if (garP.valido && !garP.vacio && garP.valor >= 0) params.productos.garrafones.precio = garP.valor;
    const cubU = leerParametro('param-cubetas-u');
    if (cubU.valido && !cubU.vacio && cubU.valor >= 0) params.productos.cubetas.unidades = cubU.valor;
    const cubP = leerParametro('param-cubetas-p');
    if (cubP.valido && !cubP.vacio && cubP.valor >= 0) params.productos.cubetas.precio = cubP.valor;

    // El precio de mercado es opcional: vacío significa "sin dato".
    ['param-precio-2024', 'param-precio-2025'].forEach((id, i) => {
        const precio = leerParametro(id);
        const clave = i === 0 ? 'precio_mercado_2024' : 'precio_mercado_2025';
        if (!precio.valido) {
            avisos.push(`Precio de mercado ${2024 + i}: ${precio.motivo}. Se conservó el valor anterior.`);
        } else if (precio.vacio) {
            params[clave] = null;
        } else if (precio.valor > 0) {
            params[clave] = precio.valor;
        } else {
            avisos.push(`El precio de mercado ${2024 + i} debe ser mayor que cero.`);
        }
    });

    captureWarnings = avisos;
    ultimosCambios = cambios;
    ultimaEdicion = cambios.length > 0 ? cambios[cambios.length - 1] : null;
    saveData(appData);
    return true;
}

/**
 * Exporta la balanza actual.
 * Las columnas numéricas se escriben SIN separadores para que el archivo
 * siga siendo legible por hoja de cálculo y vuelva a importarse sin
 * pérdida: el formato Panamá es visual, no altera el dato almacenado.
 */
function exportCSV() {
    const cabecera = 'id,cuenta,grupo,naturaleza,saldo_2023,saldo_2024,debe_2025,haber_2025';
    const filas = appData.accounts.map(a => [
        a.id,
        escaparCSV(a.cuenta),
        escaparCSV(a.grupo),
        escaparCSV(a.naturaleza),
        a.saldo_2023 === null || a.saldo_2023 === undefined ? '' : aNumero(a.saldo_2023, 0),
        a.saldo_2024 === null || a.saldo_2024 === undefined ? '' : aNumero(a.saldo_2024, 0),
        aNumero(a.debe_2025, 0),
        aNumero(a.haber_2025, 0)
    ].join(','));

    const csv = [cabecera, ...filas].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'altamira_cuentas.csv';
    a.click();
    URL.revokeObjectURL(url);
}

/**
 * Importa una balanza desde CSV.
 * Acepta importes con o sin separadores («1,335,000.00», «1.335.000,00»,
 * «1335000») y campos entrecomillados. Si algún importe es ilegible, la
 * importación se rechaza completa: no se guarda un archivo a medias.
 */
function importCSV(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        event.target.value = '';
        const filas = parsearCSV(e.target.result);
        if (filas.length < 2) {
            alert('El archivo no contiene datos de la balanza.');
            return;
        }

        const headers = filas[0].map(h => h.trim());
        const idIdx = headers.indexOf('id');
        const s23Idx = headers.indexOf('saldo_2023');
        const s24Idx = headers.indexOf('saldo_2024');
        const debeIdx = headers.indexOf('debe_2025');
        const haberIdx = headers.indexOf('haber_2025');

        if (idIdx < 0 || debeIdx < 0 || haberIdx < 0) {
            alert('El CSV no tiene las columnas requeridas: id, debe_2025, haber_2025');
            return;
        }

        const errores = [];
        let actualizadas = 0;

        for (let i = 1; i < filas.length; i++) {
            const cols = filas[i];
            const idTexto = (cols[idIdx] || '').trim();
            const id = parseInt(idTexto, 10);
            const acc = appData.accounts.find(a => a.id === id);

            if (!acc) {
                errores.push(`Fila ${i + 1}: el id «${idTexto}» no corresponde a ninguna de las 50 cuentas.`);
                continue;
            }

            const leerColumna = (indice, etiqueta) => {
                if (indice < 0) return { valor: null, ok: true };
                const texto = cols[indice];
                if (texto === undefined || texto === null || texto.trim() === '') {
                    return { valor: null, ok: true };
                }
                const parsed = parseNumero(texto);
                if (!parsed.valido) {
                    errores.push(`Fila ${i + 1} (cuenta ${id}, ${acc.cuenta}), ${etiqueta}: ${parsed.motivo} — «${texto.trim()}».`);
                    return { valor: null, ok: false };
                }
                return { valor: parsed.valor, ok: true };
            };

            const s23 = leerColumna(s23Idx, 'saldo_2023');
            const s24 = leerColumna(s24Idx, 'saldo_2024');
            const debe = leerColumna(debeIdx, 'debe_2025');
            const haber = leerColumna(haberIdx, 'haber_2025');

            if (!s23.ok || !s24.ok || !debe.ok || !haber.ok) continue;

            acc.saldo_2023 = s23.valor;
            acc.saldo_2024 = s24.valor;
            acc.debe_2025 = debe.valor === null ? 0 : debe.valor;
            acc.haber_2025 = haber.valor === null ? 0 : haber.valor;
            actualizadas++;
        }

        if (errores.length > 0) {
            alert('La importación se rechazó. Corrija el archivo y vuelva a intentarlo:\n\n' + errores.join('\n'));
            return;
        }

        saveData(appData);
        loadModule('capture');
        alert(`CSV importado correctamente: ${actualizadas} cuentas actualizadas.`);
    };
    reader.readAsText(file);
}

function renderIncomeStatement(container) {
    const inc24 = calcIncomeStatement(appData.accounts, appData.params, 2024);
    const inc25 = calcIncomeStatement(appData.accounts, appData.params, 2025);
    const div = createModuleHeader('2. Estado de resultados comparativo');
    container.appendChild(div);

    const table = document.createElement('div');
    table.className = 'table-responsive';
    table.innerHTML = `
        <table>
            <thead>
                <tr><th>Partida</th><th>2024</th><th>2025</th></tr>
            </thead>
            <tbody>
                <tr><td>Ventas brutas</td><td>${fmtMoney(inc24.ventasBrutas)}</td><td>${fmtMoney(inc25.ventasBrutas)}</td></tr>
                <tr><td>Devoluciones y descuentos</td><td>${fmtMoney(inc24.devoluciones)}</td><td>${fmtMoney(inc25.devoluciones)}</td></tr>
                <tr class="subtotal"><td>Ventas netas</td><td>${fmtMoney(inc24.ventasNetas)}</td><td>${fmtMoney(inc25.ventasNetas)}</td></tr>
                <tr><td>Costo de materiales</td><td>${fmtMoney(inc24.costoMateriales)}</td><td>${fmtMoney(inc25.costoMateriales)}</td></tr>
                <tr><td>Mano de obra directa</td><td>${fmtMoney(inc24.manoObra)}</td><td>${fmtMoney(inc25.manoObra)}</td></tr>
                <tr><td>Costos indirectos</td><td>${fmtMoney(inc24.cif)}</td><td>${fmtMoney(inc25.cif)}</td></tr>
                <tr class="subtotal"><td>Costo de ventas</td><td>${fmtMoney(inc24.costoVentas)}</td><td>${fmtMoney(inc25.costoVentas)}</td></tr>
                <tr class="subtotal"><td>Utilidad bruta</td><td>${fmtMoney(inc24.utilidadBruta)}</td><td>${fmtMoney(inc25.utilidadBruta)}</td></tr>
                <tr><td>Gastos de operación</td><td>${fmtMoney(inc24.gastosOperativos)}</td><td>${fmtMoney(inc25.gastosOperativos)}</td></tr>
                <tr class="subtotal"><td>Utilidad de operación (UAII)</td><td>${fmtMoney(inc24.uaii)}</td><td>${fmtMoney(inc25.uaii)}</td></tr>
                <tr><td>Ingresos financieros</td><td>${fmtMoney(inc24.ingresosFinancieros)}</td><td>${fmtMoney(inc25.ingresosFinancieros)}</td></tr>
                <tr><td>Gastos por intereses</td><td>${fmtMoney(-inc24.intereses)}</td><td>${fmtMoney(-inc25.intereses)}</td></tr>
                <tr><td>Pérdidas extraordinarias</td><td>${fmtMoney(-inc24.perdidasExtra)}</td><td>${fmtMoney(-inc25.perdidasExtra)}</td></tr>
                <tr class="subtotal"><td>Utilidad antes de impuestos</td><td>${fmtMoney(inc24.uai)}</td><td>${fmtMoney(inc25.uai)}</td></tr>
                <tr><td>ISR del periodo</td><td>${fmtMoney(-inc24.isr)}</td><td>${fmtMoney(-inc25.isr)}</td></tr>
                <tr class="total"><td>Utilidad neta</td><td>${fmtMoney(inc24.utilidadNeta)}</td><td>${fmtMoney(inc25.utilidadNeta)}</td></tr>
                <tr><td>Utilidad por acción</td><td>${fmtImporteND(inc24.upa, inc24.upaMotivo)}</td><td>${fmtImporteND(inc25.upa, inc25.upaMotivo)}</td></tr>
            </tbody>
        </table>
    `;
    div.appendChild(table);
}

// Filas del balance general. Se declaran una sola vez para que las dos
// presentaciones (comparativa y por años) no puedan divergir.
// Cada partida es [tipo, texto, fn] y `fn` extrae el importe del balance.
const BALANCE_FILAS = [
    ['seccion', 'Activos'],
    ['fila', 'Caja y bancos', b => b.caja],
    ['fila', 'Valores negociables', b => b.valoresNegociables],
    ['fila', 'Cuentas por cobrar netas', b => b.cxcNetas],
    ['fila', 'Inventario total', b => b.inventarioTotal],
    ['fila', 'Gastos pagados por anticipado', b => b.pagosAnticipados],
    ['subtotal', 'Activos circulantes', b => b.activoCirculante],
    ['fila', 'Activos fijos netos', b => b.activoFijoNeto],
    ['fila', 'Otros activos netos', b => b.otrosActivosNetos],
    ['total', 'Total activos', b => b.totalActivos],
    ['seccion', 'Pasivos y capital'],
    ['fila', 'Pasivos circulantes', b => b.pasivoCirculante],
    ['fila', 'Pasivos a largo plazo', b => b.pasivoLargoPlazo],
    ['subtotal', 'Total pasivos', b => b.totalPasivos],
    ['fila', 'Capital contable', b => b.capitalContable],
    ['total', 'Total pasivos y capital', b => b.totalPasivosCapital],
    ['seccion', 'Conciliación utilidades retenidas'],
    ['fila', 'Retenidas al inicio', b => b.retenidasInicio],
    ['fila', 'Utilidad neta', b => b.incomeStatement.utilidadNeta],
    ['fila', 'Dividendos declarados', b => b.dividendosDeclarados],
    ['total', 'Retenidas al cierre', b => b.retenidasCierre]
];

// Fila del balance en la presentación comparativa: una columna por año.
function filaBalanceComparativa(fila, bal24, bal25) {
    const [tipo, texto, fn] = fila;
    if (tipo === 'seccion') {
        return `<tr class="subtotal"><td colspan="3"><strong>${texto}</strong></td></tr>`;
    }
    return `<tr class="${tipo}"><td>${texto}</td><td>${fmtMoney(fn(bal24))}</td><td>${fmtMoney(fn(bal25))}</td></tr>`;
}

// Fila del balance en la presentación por años: una sola columna de importe.
function filaBalanceAnio(fila, bal) {
    const [tipo, texto, fn] = fila;
    if (tipo === 'seccion') {
        return `<tr class="subtotal"><td colspan="2"><strong>${texto}</strong></td></tr>`;
    }
    return `<tr class="${tipo}"><td>${texto}</td><td>${fmtMoney(fn(bal))}</td></tr>`;
}

function renderBalance(container) {
    const bal24 = calcBalance(appData.accounts, appData.params, 2024);
    const bal25 = calcBalance(appData.accounts, appData.params, 2025);
    const comparativo = balanceVista === 'comparativo';

    const div = createModuleHeader(comparativo
        ? '3. Balance general comparativo'
        : '3. Balance general por años');
    container.appendChild(div);

    // ── Filtro de presentación ───────────────────────────────────────────
    const filterBar = document.createElement('div');
    filterBar.className = 'filter-bar';
    filterBar.innerHTML = `
        <div class="filter-group">
            <span class="filter-label">Presentación</span>
            <div class="filter-pills">
                <button type="button" class="filter-pill${comparativo ? ' active' : ''}" data-vista="comparativo">
                    Comparativo<span class="pill-count">2024 · 2025</span>
                </button>
                <button type="button" class="filter-pill${!comparativo ? ' active' : ''}" data-vista="anios">
                    Un balance por año<span class="pill-count">2</span>
                </button>
            </div>
        </div>
    `;
    div.appendChild(filterBar);

    filterBar.querySelectorAll('[data-vista]').forEach(btn => {
        btn.addEventListener('click', () => {
            balanceVista = btn.dataset.vista;
            loadModule('balance');
        });
    });

    if (comparativo) {
        const table = document.createElement('div');
        table.className = 'table-responsive';
        table.innerHTML = `
            <table>
                <thead><tr><th>Partida</th><th>2024</th><th>2025</th></tr></thead>
                <tbody>
                    ${BALANCE_FILAS.map(fila => filaBalanceComparativa(fila, bal24, bal25)).join('')}
                </tbody>
            </table>
        `;
        div.appendChild(table);
    } else {
        const grid = document.createElement('div');
        grid.className = 'balance-years';
        grid.innerHTML = [
            { year: 2024, bal: bal24 },
            { year: 2025, bal: bal25 }
        ].map(({ year, bal }) => `
            <section class="balance-year">
                <header class="balance-year__head">
                    <span>Balance general</span>
                    <span class="balance-year__tag">${year}</span>
                </header>
                <div class="table-responsive table-responsive--flush">
                    <table>
                        <thead><tr><th>Partida</th><th>Importe</th></tr></thead>
                        <tbody>
                            ${BALANCE_FILAS.map(fila => filaBalanceAnio(fila, bal)).join('')}
                        </tbody>
                    </table>
                </div>
            </section>
        `).join('');
        div.appendChild(grid);
    }
}

function renderCashFlow(container) {
    const cf = calcCashFlow(appData.accounts, appData.params);
    const div = createModuleHeader('4. Estado de flujo de efectivo (método indirecto)');
    container.appendChild(div);

    [2024, 2025].forEach(year => {
        const ycf = cf[year];
        const section = document.createElement('div');
        section.className = 'module';
        section.innerHTML = `<h3>Año ${year}</h3>`;
        section.innerHTML += `
            <div class="table-responsive">
                <table>
                    <thead><tr><th>Concepto</th><th>USD</th></tr></thead>
                    <tbody>
                        <tr class="subtotal"><td colspan="2"><strong>Actividades de operación</strong></td></tr>
                        <tr><td>Utilidad neta</td><td>${fmtMoney(ycf.op.utilidadNeta)}</td></tr>
                        <tr><td>Depreciación</td><td>${fmtMoney(ycf.op.depreciacion)}</td></tr>
                        <tr><td>Amortización de intangibles</td><td>${fmtMoney(ycf.op.amortizacion)}</td></tr>
                        <tr><td>Variación cuentas por cobrar netas</td><td>${fmtMoney(ycf.op.efectoCartera)}</td></tr>
                        <tr><td>Variación de inventarios</td><td>${fmtMoney(ycf.op.efectoInventario)}</td></tr>
                        <tr><td>Variación de pagos anticipados</td><td>${fmtMoney(ycf.op.efectoAnticipados)}</td></tr>
                        <tr><td>Variación de proveedores</td><td>${fmtMoney(ycf.op.efectoProveedores)}</td></tr>
                        <tr><td>Variación gastos acumulados</td><td>${fmtMoney(ycf.op.efectoGastosAcum)}</td></tr>
                        <tr><td>Variación ISR por pagar</td><td>${fmtMoney(ycf.op.efectoIsrPorPagar)}</td></tr>
                        <tr class="total"><td>Flujo neto de operación</td><td>${fmtMoney(ycf.op.operacion)}</td></tr>
                        <tr class="subtotal"><td colspan="2"><strong>Actividades de inversión</strong></td></tr>
                        <tr><td>Compra de activos fijos</td><td>${fmtMoney(ycf.inv.compraFijos)}</td></tr>
                        <tr><td>Compra de intangibles</td><td>${fmtMoney(ycf.inv.compraIntangibles)}</td></tr>
                        <tr><td>Venta neta de valores negociables</td><td>${fmtMoney(ycf.inv.deltaValoresNeg)}</td></tr>
                        <tr><td>Movimiento neto inversiones a largo plazo</td><td>${fmtMoney(ycf.inv.deltaInvLargo)}</td></tr>
                        <tr class="total"><td>Flujo neto de inversión</td><td>${fmtMoney(ycf.inv.inversion)}</td></tr>
                        <tr class="subtotal"><td colspan="2"><strong>Actividades de financiamiento</strong></td></tr>
                        <tr><td>Aumento documentos por pagar</td><td>${fmtMoney(ycf.fin.deltaDoc)}</td></tr>
                        <tr><td>Préstamo largo plazo (movimiento neto)</td><td>${fmtMoney(ycf.fin.deltaPorcion + ycf.fin.deltaPrestamoLargo)}</td></tr>
                        <tr><td>Movimiento de bonos</td><td>${fmtMoney(ycf.fin.deltaBonos)}</td></tr>
                        <tr><td>Dividendos pagados</td><td>${fmtMoney(ycf.fin.dividendosPagados)}</td></tr>
                        <tr class="total"><td>Flujo neto de financiamiento</td><td>${fmtMoney(ycf.fin.financiamiento)}</td></tr>
                        <tr class="total"><td>Variación neta de caja</td><td>${fmtMoney(ycf.variacion)}</td></tr>
                        <tr><td>Caja inicial</td><td>${fmtMoney(ycf.cajaInicio)}</td></tr>
                        <tr class="total"><td>Caja final</td><td>${fmtMoney(ycf.cajaFin)}</td></tr>
                        <tr class="total"><td>Flujo de efectivo libre</td><td>${fmtMoney(ycf.flujoLibre)}</td></tr>
                    </tbody>
                </table>
            </div>
        `;
        div.appendChild(section);
    });
}

function renderRatios(container) {
    const ratios = calcRatios(appData.accounts, appData.params);
    const dupont = calcDuPont(appData.accounts, appData.params);
    const div = createModuleHeader('5. Razones financieras y sistema Du Pont');
    container.appendChild(div);

    // ── Barra de filtros ────────────────────────────────────────────────
    const filterBar = document.createElement('div');
    filterBar.className = 'filter-bar';
    filterBar.innerHTML = `
        <div class="filter-group">
            <span class="filter-label">Categoría contable</span>
            <div class="filter-pills">
                <button type="button" class="filter-pill${ratioFilter.categoria === 'todas' ? ' active' : ''}" data-cat="todas">Todas<span class="pill-count">${RATIO_DEFS.length}</span></button>
                ${CATEGORIAS_RAZONES.map(c => `
                    <button type="button" class="filter-pill${ratioFilter.categoria === c.id ? ' active' : ''}" data-cat="${c.id}">
                        <span class="cat-dot cat-${c.id}"></span>${c.nombre}<span class="pill-count">${c.razones.length}</span>
                    </button>`).join('')}
            </div>
        </div>
        <div class="filter-group">
            <span class="filter-label">Semáforo vs. industria (2025)</span>
            <div class="filter-pills">
                <button type="button" class="filter-pill${ratioFilter.estado === 'todas' ? ' active' : ''}" data-est="todas">Todos</button>
                <button type="button" class="filter-pill${ratioFilter.estado === 'favorable' ? ' active' : ''}" data-est="favorable">Favorables</button>
                <button type="button" class="filter-pill${ratioFilter.estado === 'desfavorable' ? ' active' : ''}" data-est="desfavorable">Desfavorables</button>
                <button type="button" class="filter-pill${ratioFilter.estado === 'igual' ? ' active' : ''}" data-est="igual">Iguales a referencia</button>
            </div>
        </div>
    `;
    div.appendChild(filterBar);

    filterBar.querySelectorAll('[data-cat]').forEach(btn => {
        btn.addEventListener('click', () => {
            ratioFilter.categoria = btn.dataset.cat;
            loadModule('ratios');
        });
    });
    filterBar.querySelectorAll('[data-est]').forEach(btn => {
        btn.addEventListener('click', () => {
            ratioFilter.estado = btn.dataset.est;
            loadModule('ratios');
        });
    });

    // ── Alcance del filtro y semáforo ───────────────────────────────────
    const catActiva = CATEGORIAS_RAZONES.find(c => c.id === ratioFilter.categoria);
    const enCategoria = RATIO_DEFS.filter(def => !catActiva || categoriaDe(def.key).id === catActiva.id);
    const visibles = enCategoria.filter(def => {
        if (ratioFilter.estado === 'todas') return true;
        return estadoRazon(def, ratios, 2025).key === ratioFilter.estado;
    });

    const semaforos = visibles.map(def => estadoRazon(def, ratios, 2025).key);
    const nFav = semaforos.filter(s => s === 'favorable').length;
    const nDesf = semaforos.filter(s => s === 'desfavorable').length;
    const nIgual = semaforos.filter(s => s === 'igual').length;

    const resumen = document.createElement('div');
    resumen.className = 'filter-summary';
    resumen.innerHTML = `
        ${catActiva ? `<div class="filter-note"><strong>${catActiva.nombre}:</strong> ${catActiva.descripcion}</div>` : ''}
        <div class="filter-summary-row">
            <span class="summary-chip">Mostrando <strong>${visibles.length}</strong> de ${RATIO_DEFS.length} razones</span>
            ${visibles.length ? `
                <span class="summary-chip"><span class="status-dot status-favorable"></span>${nFav} favorable${nFav === 1 ? '' : 'es'}</span>
                <span class="summary-chip"><span class="status-dot status-unfavorable"></span>${nDesf} desfavorable${nDesf === 1 ? '' : 'es'}</span>
                ${nIgual ? `<span class="summary-chip"><span class="status-dot status-neutral"></span>${nIgual} igual${nIgual === 1 ? '' : 'es'} a referencia</span>` : ''}
            ` : ''}
        </div>
    `;
    div.appendChild(resumen);

    // ── Tabla de razones ─────────────────────────────────────────────────
    const table = document.createElement('div');
    table.className = 'table-responsive';

    if (visibles.length === 0) {
        table.innerHTML = `<div class="empty-state">Ninguna razón cumple con los filtros seleccionados.</div>`;
    } else {
        let html = `<table><thead><tr><th>Razón</th><th>2024</th><th>Estado</th><th>2025</th><th>Estado</th><th>Industria</th><th>Favorable</th></tr></thead><tbody>`;
        visibles.forEach(def => {
            const r24 = ratios[2024][def.key];
            const r25 = ratios[2025][def.key];
            const refVal = r24.ref;
            const s24 = estadoRazon(def, ratios, 2024);
            const s25row = estadoRazon(def, ratios, 2025);
            const cat = categoriaDe(def.key);
            html += `<tr>
                <td>
                    <div class="ratio-name">${def.nombre}</div>
                    <div class="ratio-cat"><span class="cat-dot cat-${cat.id}"></span>${cat.nombre}</div>
                </td>
                <td>${def.fmt(r24.value)}</td>
                <td><span class="status-dot ${s24.class}"></span>${s24.text}</td>
                <td>${def.fmt(r25.value)}</td>
                <td><span class="status-dot ${s25row.class}"></span>${s25row.text}</td>
                <td>${def.fmt(refVal)}</td>
                <td>${r24.favorable === 'mayor' ? 'Mayor' : 'Menor'}</td>
            </tr>`;
        });
        html += `</tbody></table>`;
        table.innerHTML = html;
    }
    div.appendChild(table);

    const dupontDiv = document.createElement('div');
    dupontDiv.className = 'module';
    dupontDiv.innerHTML = `<h3>Sistema Du Pont</h3>`;
    dupontDiv.innerHTML += `
        <div class="filter-note">Descompone el ROE —perteneciente a la categoría de <strong>Rentabilidad</strong>— en margen neto, rotación de activos totales y apalancamiento, e identifica el aporte de cada factor a la variación del ROE.</div>
        <div class="table-responsive">
            <table>
                <thead><tr><th>Factor</th><th>2024</th><th>2025</th></tr></thead>
                <tbody>
                    <tr><td>Margen neto</td><td>${fmtPct(dupont[2024].m * 100)}</td><td>${fmtPct(dupont[2025].m * 100)}</td></tr>
                    <tr><td>Rotación de activos totales</td><td>${fmtFactor(dupont[2024].t)}</td><td>${fmtFactor(dupont[2025].t)}</td></tr>
                    <tr><td>Deudas / activos</td><td>${fmtPct(dupont[2024].d * 100)}</td><td>${fmtPct(dupont[2025].d * 100)}</td></tr>
                    <tr><td>Multiplicador del capital</td><td>${fmtFactor(dupont[2024].L)}</td><td>${fmtFactor(dupont[2025].L)}</td></tr>
                    <tr class="subtotal"><td>ROA</td><td>${fmtPct(dupont[2024].roa * 100)}</td><td>${fmtPct(dupont[2025].roa * 100)}</td></tr>
                    <tr class="total"><td>ROE</td><td>${fmtPct(dupont[2024].roe * 100)}</td><td>${fmtPct(dupont[2025].roe * 100)}</td></tr>
                </tbody>
            </table>
        </div>
        <h4>Aportes a la variación del ROE</h4>
        <div class="table-responsive">
            <table>
                <thead><tr><th>Factor</th><th>Aporte (p.p.)</th></tr></thead>
                <tbody>
                    <tr><td>Margen</td><td>${fmtPuntos(dupont.aportes.margen)}</td></tr>
                    <tr><td>Rotación</td><td>${fmtPuntos(dupont.aportes.rotacion)}</td></tr>
                    <tr><td>Apalancamiento</td><td>${fmtPuntos(dupont.aportes.apalancamiento)}</td></tr>
                    <tr class="total"><td>Variación total</td><td>${fmtPuntos(dupont.aportes.total)}</td></tr>
                </tbody>
            </table>
        </div>
    `;
    div.appendChild(dupontDiv);
}

function renderAnalysis(container) {
    const inc24 = calcIncomeStatement(appData.accounts, appData.params, 2024);
    const inc25 = calcIncomeStatement(appData.accounts, appData.params, 2025);
    const bal24 = calcBalance(appData.accounts, appData.params, 2024);
    const bal25 = calcBalance(appData.accounts, appData.params, 2025);
    const div = createModuleHeader('6. Análisis horizontal y vertical');
    container.appendChild(div);

    /**
     * Variación porcentual. Si la base es cero no hay porcentaje que
     * calcular: se presenta «N/D» junto al cambio absoluto.
     */
    function pctChange(curr, prev) {
        if (!esNumero(prev) || prev === 0) return null;
        if (!esNumero(curr)) return null;
        return ((curr - prev) / prev) * 100;
    }

    /** Participación porcentual sobre una base; «N/D» si la base es cero. */
    function pctSobre(valor, base) {
        if (!esNumero(base) || base === 0) return null;
        if (!esNumero(valor)) return null;
        return (valor / base) * 100;
    }

    // ── Estado de resultados ─────────────────────────────────────────────
    const incomeRows = [
        { name: 'Ventas brutas', v24: inc24.ventasBrutas, v25: inc25.ventasBrutas },
        { name: 'Devoluciones y descuentos', v24: -inc24.devoluciones, v25: -inc25.devoluciones },
        { name: 'Ventas netas', v24: inc24.ventasNetas, v25: inc25.ventasNetas, bold: true },
        { name: 'Costo de materiales', v24: inc24.costoMateriales, v25: inc25.costoMateriales },
        { name: 'Mano de obra directa', v24: inc24.manoObra, v25: inc25.manoObra },
        { name: 'Costos indirectos', v24: inc24.cif, v25: inc25.cif },
        { name: 'Costo de ventas', v24: inc24.costoVentas, v25: inc25.costoVentas, bold: true },
        { name: 'Utilidad bruta', v24: inc24.utilidadBruta, v25: inc25.utilidadBruta, bold: true }
    ];

    // Detalle de gastos de operación por cuenta (los 12 renglones del caso).
    inc24.detalleGastos.forEach(g24 => {
        const g25 = inc25.detalleGastos.find(g => g.id === g24.id);
        incomeRows.push({ name: g24.nombre, v24: g24.valor, v25: g25 ? g25.valor : 0, detalle: true });
    });

    incomeRows.push(
        { name: 'Gastos de operación', v24: inc24.gastosOperativos, v25: inc25.gastosOperativos, bold: true },
        { name: 'UAII', v24: inc24.uaii, v25: inc25.uaii, bold: true },
        { name: 'Ingresos financieros', v24: inc24.ingresosFinancieros, v25: inc25.ingresosFinancieros },
        { name: 'Intereses', v24: -inc24.intereses, v25: -inc25.intereses },
        { name: 'Pérdidas extraordinarias', v24: -inc24.perdidasExtra, v25: -inc25.perdidasExtra },
        { name: 'UAI', v24: inc24.uai, v25: inc25.uai, bold: true },
        { name: 'ISR del periodo', v24: inc24.isr, v25: inc25.isr },
        { name: 'Utilidad neta', v24: inc24.utilidadNeta, v25: inc25.utilidadNeta, bold: true }
    );

    let html = `<h3>Estado de resultados</h3>
        <div class="table-responsive"><table><thead><tr><th>Partida</th><th>2024</th><th>2025</th><th>Δ USD</th><th>Δ %</th><th>% VN 2024</th><th>% VN 2025</th></tr></thead><tbody>`;
    incomeRows.forEach(r => {
        const delta = r.v25 - r.v24;
        const pct = pctChange(r.v25, r.v24);
        const rowClass = r.bold ? 'subtotal' : (r.detalle ? 'detalle' : '');
        html += `<tr class="${rowClass}">
            <td>${esc(r.name)}</td>
            <td>${fmtMoney(r.v24)}</td>
            <td>${fmtMoney(r.v25)}</td>
            <td>${fmtMoney(delta)}</td>
            <td>${pct === null ? TEXTO_SIN_DATOS : fmtPct(pct)}</td>
            <td>${fmtPct(pctSobre(r.v24, inc24.ventasNetas))}</td>
            <td>${fmtPct(pctSobre(r.v25, inc25.ventasNetas))}</td>
        </tr>`;
    });
    html += `</tbody></table></div>`;

    // ── Balance general ──────────────────────────────────────────────────
    // Las cuentas correctoras conservan el signo del estado (negativo).
    const balanceRows = [
        { seccion: 'Activos' },
        { name: 'Caja y bancos', v24: bal24.caja, v25: bal25.caja },
        { name: 'Valores negociables', v24: bal24.valoresNegociables, v25: bal25.valoresNegociables },
        { name: 'Cuentas por cobrar comerciales', v24: bal24.cxcBrutas, v25: bal25.cxcBrutas },
        { name: 'Estimación para cuentas incobrables', v24: -bal24.estimacionCxc, v25: -bal25.estimacionCxc },
        { name: 'Cuentas por cobrar netas', v24: bal24.cxcNetas, v25: bal25.cxcNetas, bold: true },
        { name: 'Inventario total', v24: bal24.inventarioTotal, v25: bal25.inventarioTotal },
        { name: 'Gastos pagados por anticipado', v24: bal24.pagosAnticipados, v25: bal25.pagosAnticipados },
        { name: 'Activos circulantes', v24: bal24.activoCirculante, v25: bal25.activoCirculante, bold: true },
        { name: 'Terrenos', v24: bal24.terrenos, v25: bal25.terrenos },
        { name: 'Edificios', v24: bal24.edificios, v25: bal25.edificios },
        { name: 'Maquinaria y equipo', v24: bal24.maquinaria, v25: bal25.maquinaria },
        { name: 'Equipo de transporte', v24: bal24.equipoTransporte, v25: bal25.equipoTransporte },
        { name: 'Mobiliario y equipo de oficina', v24: bal24.mobiliario, v25: bal25.mobiliario },
        { name: 'Activos fijos al costo', v24: bal24.activoFijoBruto, v25: bal25.activoFijoBruto, bold: true },
        { name: 'Depreciación acumulada', v24: -bal24.depreciacionAcumulada, v25: -bal25.depreciacionAcumulada },
        { name: 'Activos fijos netos', v24: bal24.activoFijoNeto, v25: bal25.activoFijoNeto, bold: true },
        { name: 'Activos intangibles', v24: bal24.intangiblesBruto, v25: bal25.intangiblesBruto },
        { name: 'Amortización acumulada de intangibles', v24: -bal24.amortAcumulada, v25: -bal25.amortAcumulada },
        { name: 'Inversiones a largo plazo', v24: bal24.inversionesLargoPlazo, v25: bal25.inversionesLargoPlazo },
        { name: 'Otros activos netos', v24: bal24.otrosActivosNetos, v25: bal25.otrosActivosNetos, bold: true },
        { name: 'Total activos', v24: bal24.totalActivos, v25: bal25.totalActivos, total: true },
        { seccion: 'Pasivos y capital' },
        { name: 'Cuentas por pagar a proveedores', v24: bal24.proveedores, v25: bal25.proveedores },
        { name: 'Documentos por pagar', v24: bal24.documentosPagar, v25: bal25.documentosPagar },
        { name: 'Gastos acumulados por pagar', v24: bal24.gastosAcumulados, v25: bal25.gastosAcumulados },
        { name: 'Impuesto sobre la renta por pagar', v24: bal24.isrPorPagar, v25: bal25.isrPorPagar },
        { name: 'Porción corriente de la deuda a largo plazo', v24: bal24.porcionCorrienteDeuda, v25: bal25.porcionCorrienteDeuda },
        { name: 'Dividendos por pagar', v24: bal24.dividendosPorPagar, v25: bal25.dividendosPorPagar },
        { name: 'Pasivos circulantes', v24: bal24.pasivoCirculante, v25: bal25.pasivoCirculante, bold: true },
        { name: 'Préstamo bancario a largo plazo', v24: bal24.prestamoLargo, v25: bal25.prestamoLargo },
        { name: 'Bonos por pagar', v24: bal24.bonos, v25: bal25.bonos },
        { name: 'Pasivos a largo plazo', v24: bal24.pasivoLargoPlazo, v25: bal25.pasivoLargoPlazo, bold: true },
        { name: 'Total pasivos', v24: bal24.totalPasivos, v25: bal25.totalPasivos, bold: true },
        { name: 'Capital común', v24: bal24.capitalComun, v25: bal25.capitalComun },
        { name: 'Capital pagado en exceso del valor nominal', v24: bal24.capitalPagadoExceso, v25: bal25.capitalPagadoExceso },
        { name: 'Utilidades retenidas al cierre', v24: bal24.retenidasCierre, v25: bal25.retenidasCierre },
        { name: 'Capital contable', v24: bal24.capitalContable, v25: bal25.capitalContable, bold: true },
        { name: 'Total pasivos y capital contable', v24: bal24.totalPasivosCapital, v25: bal25.totalPasivosCapital, total: true }
    ];

    html += `<h3>Balance general</h3>
        <div class="table-responsive"><table><thead><tr><th>Partida</th><th>2024</th><th>2025</th><th>Δ USD</th><th>Δ %</th><th>% activo 2024</th><th>% activo 2025</th></tr></thead><tbody>`;
    balanceRows.forEach(r => {
        if (r.seccion) {
            html += `<tr class="subtotal"><td colspan="7"><strong>${esc(r.seccion)}</strong></td></tr>`;
            return;
        }
        const delta = r.v25 - r.v24;
        const pct = pctChange(r.v25, r.v24);
        const rowClass = r.total ? 'total' : (r.bold ? 'subtotal' : '');
        html += `<tr class="${rowClass}">
            <td>${esc(r.name)}</td>
            <td>${fmtMoney(r.v24)}</td>
            <td>${fmtMoney(r.v25)}</td>
            <td>${fmtMoney(delta)}</td>
            <td>${pct === null ? TEXTO_SIN_DATOS : fmtPct(pct)}</td>
            <td>${fmtPct(pctSobre(r.v24, bal24.totalActivos))}</td>
            <td>${fmtPct(pctSobre(r.v25, bal25.totalActivos))}</td>
        </tr>`;
    });
    html += `</tbody></table></div>`;

    // ── Análisis horizontal y vertical por cuenta ─────────────────────────
    // Cada una de las 50 cuentas con su cambio absoluto y porcentual y su
    // participación vertical: sobre las ventas netas para las cuentas de
    // resultado y sobre el total de activos para las de balance.
    const hv = calcHorizontalVertical(appData.accounts, appData.params);
    html += `<h3>Análisis por cuenta (las 50 de la balanza)</h3>
        <p class="nota-formato">El signo conserva el del estado: las cuentas correctoras y las deducciones del resultado van en negativo.
        La participación vertical se mide sobre las <strong>ventas netas</strong> del año en las cuentas de resultado y sobre el
        <strong>total de activos</strong> en las cuentas de balance.</p>
        <div class="table-responsive"><table><thead><tr>
            <th>ID</th><th>Cuenta</th><th>Tipo</th><th>2024</th><th>2025</th><th>Δ USD</th><th>Δ %</th>
            <th>% vert. 2024</th><th>% vert. 2025</th><th>Base vertical</th>
        </tr></thead><tbody>`;
    hv.filas.forEach(f => {
        html += `<tr>
            <td>${f.id}</td>
            <td>${esc(f.cuenta)}</td>
            <td>${f.tipo === 'resultado' ? 'Resultado' : 'Balance'}</td>
            <td>${fmtMoney(f.v24)}</td>
            <td>${fmtMoney(f.v25)}</td>
            <td>${fmtMoney(f.delta)}</td>
            <td>${f.pctCambio === null ? TEXTO_SIN_DATOS : fmtPct(f.pctCambio)}</td>
            <td>${fmtPct(f.pctVertical24)}</td>
            <td>${fmtPct(f.pctVertical25)}</td>
            <td>${esc(f.baseVertical)}</td>
        </tr>`;
    });
    html += `</tbody></table></div>`;

    div.innerHTML += html;

    const chartsDiv = document.createElement('div');
    chartsDiv.className = 'grid-2';
    chartsDiv.innerHTML = `
        <div class="card"><h3>Cambio de 2024 a 2025 (%)</h3><div id="chart-horizontal" class="canvas-container"></div></div>
        <div class="card"><h3>Cómo se financian los activos (%)</h3><div id="chart-vertical" class="canvas-container"></div></div>
    `;
    div.appendChild(chartsDiv);

    setTimeout(() => {
        createBarChart('chart-horizontal',
            ['Ventas netas', 'Costo de ventas', 'UAII', 'Utilidad neta'],
            [pctChange(inc25.ventasNetas, inc24.ventasNetas), pctChange(inc25.costoVentas, inc24.costoVentas), pctChange(inc25.uaii, inc24.uaii), pctChange(inc25.utilidadNeta, inc24.utilidadNeta)],
            { title: 'Cambio de 2024 a 2025', yLabel: 'Variación (%)', minY: -60, maxY: 20, suffix: '%', valueDecimals: 2, yDecimals: 0 }
        );
        createBarChart('chart-vertical',
            ['Pasivo 2024', 'Pasivo 2025', 'Capital 2024', 'Capital 2025'],
            [pctSobre(bal24.totalPasivos, bal24.totalActivos), pctSobre(bal25.totalPasivos, bal25.totalActivos), pctSobre(bal24.capitalContable, bal24.totalActivos), pctSobre(bal25.capitalContable, bal25.totalActivos)],
            { title: 'Estructura financiera', yLabel: '% del activo total', minY: 0, maxY: 60, suffix: '%', valueDecimals: 2 }
        );
    }, 0);
}

/**
 * Convierte el texto de las respuestas (con **negritas**) en HTML seguro.
 */
function formatearTexto(texto) {
    return esc(texto).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

// Nombre visible de cada módulo, para los enlaces cruzados.
const NOMBRE_MODULOS = {
    capture: '1. Captura',
    income: '2. Estado de resultados',
    balance: '3. Balance',
    cashflow: '4. Flujo de efectivo',
    ratios: '5. Razones y Du Pont',
    analysis: '6. Análisis horizontal y vertical',
    indicators: '7. Indicadores complementarios',
    questions: '8. Preguntas de análisis'
};

/**
 * Módulo 8: respuestas a las consignas del parcial.
 * Las respuestas se redactan con los resultados del aplicativo, de modo que
 * cambian en el momento en que se edita una cuenta.
 */
function renderQuestions(container) {
    const respuestas = construirRespuestasAnalisis();
    const div = createModuleHeader('8. Preguntas de análisis — ronda de sustentación');
    container.appendChild(div);

    const intro = document.createElement('p');
    intro.className = 'nota-formato';
    intro.innerHTML = `Las siete consignas del parcial están respondidas con las cifras que produce el aplicativo.
        Al editar una cuenta en <strong>Captura</strong>, estas respuestas se recalculan: no hay texto ni cifras fijas.
        Seleccione una consigna para repasarla o imprima todas con <strong>Todas</strong>.`;
    div.appendChild(intro);

    // ── Navegación entre consignas ───────────────────────────────────────
    const nav = document.createElement('div');
    nav.className = 'filter-bar';
    nav.innerHTML = `
        <div class="filter-group">
            <span class="filter-label">Consigna</span>
            <div class="filter-pills">
                <button type="button" class="filter-pill${preguntaSeleccionada === 'todas' ? ' active' : ''}" data-preg="todas">Todas<span class="pill-count">${respuestas.length}</span></button>
                ${respuestas.map(r => `<button type="button" class="filter-pill${preguntaSeleccionada === r.id ? ' active' : ''}" data-preg="${r.id}">${r.id}</button>`).join('')}
            </div>
        </div>
    `;
    div.appendChild(nav);

    nav.querySelectorAll('[data-preg]').forEach(btn => {
        btn.addEventListener('click', () => {
            preguntaSeleccionada = btn.dataset.preg;
            loadModule('questions');
        });
    });

    const visibles = preguntaSeleccionada === 'todas'
        ? respuestas
        : respuestas.filter(r => r.id === preguntaSeleccionada);

    if (visibles.length === 0) {
        const vacio = document.createElement('div');
        vacio.className = 'empty-state';
        vacio.textContent = 'No hay ninguna consigna seleccionada.';
        div.appendChild(vacio);
        return;
    }

    visibles.forEach(r => {
        const card = document.createElement('div');
        card.className = 'module pregunta-card';

        const encabezado = `
            <div class="pregunta-head">
                <span class="literal">${esc(r.id)}</span>
                <h3>${esc(r.titulo)}</h3>
                <button type="button" class="btn btn-secondary btn-ir-modulo" data-modulo="${r.modulo}">Ver ${esc(NOMBRE_MODULOS[r.modulo] || r.modulo)}</button>
            </div>
            <blockquote class="enunciado">${esc(r.enunciado)}</blockquote>
        `;

        // Cuerpo de la respuesta.
        const cuerpo = r.respuesta.map(bloque => {
            if (bloque.tipo === 'lista') {
                return `<ul class="respuesta-lista">${bloque.items.map(i => `<li>${formatearTexto(i)}</li>`).join('')}</ul>`;
            }
            return `<p>${formatearTexto(bloque.texto)}</p>`;
        }).join('');

        // Puntos clave para la sustentación.
        const clave = (r.puntosClave && r.puntosClave.length)
            ? `<div class="puntos-clave">
                   <h4>Puntos clave para la sustentación</h4>
                   <ul>${r.puntosClave.map(p => `<li>${formatearTexto(p)}</li>`).join('')}</ul>
               </div>`
            : '';

        // Tabla de cifras de respaldo.
        let evidencia = '';
        if (r.evidencia && r.evidencia.filas.length) {
            const cols = r.evidencia.columnas;
            const tieneNota = cols.length > 3;
            evidencia = `<div class="evidencia">
                <h4>${esc(r.evidencia.titulo || 'Cifras de respaldo')}</h4>
                <div class="table-responsive">
                    <table>
                        <thead><tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead>
                        <tbody>
                            ${r.evidencia.filas.map(f => `<tr>
                                <td>${esc(f.etiqueta)}</td>
                                <td>${valorEvidencia(f.v24, f.tipo)}</td>
                                <td>${valorEvidencia(f.v25, f.tipo)}</td>
                                ${tieneNota ? `<td>${f.nota ? esc(f.nota) : '—'}</td>` : ''}
                            </tr>`).join('')}
                        </tbody>
                    </table>
                </div>
            </div>`;
        }

        card.innerHTML = encabezado + `<div class="respuesta">${cuerpo}</div>` + clave + evidencia;
        container.appendChild(card);

        const btnModulo = card.querySelector('.btn-ir-modulo');
        if (btnModulo) {
            btnModulo.addEventListener('click', () => loadModule(btnModulo.dataset.modulo));
        }
    });
}

function renderIndicators(container) {
    const indicators = calcIndicators(appData.accounts, appData.params);
    const dupont = calcDuPont(appData.accounts, appData.params);
    const div = createModuleHeader('7. Indicadores complementarios');
    container.appendChild(div);

    const escenario = indicators.escudo.escenario;

    div.innerHTML += `
        <h3>a. Escudo fiscal</h3>
        <div class="table-responsive">
            <table><thead><tr><th>Concepto</th><th>USD</th></tr></thead>
            <tbody>
                <tr><td>Ahorro fiscal por depreciación</td><td>${fmtMoney(indicators.escudo.dep)}</td></tr>
                <tr><td>Ahorro fiscal por amortización</td><td>${fmtMoney(indicators.escudo.amort)}</td></tr>
                <tr class="total"><td>Escudo fiscal total</td><td>${fmtMoney(indicators.escudo.total)}</td></tr>
            </tbody></table>
        </div>

        <h4>Escenario 2025: con los gastos registrados y sin depreciación ni amortización</h4>
        <div class="table-responsive">
            <table><thead><tr><th>Concepto</th><th>Con los gastos registrados</th><th>Sin depreciación ni amortización</th></tr></thead>
            <tbody>
                <tr><td>Utilidad antes de impuestos</td><td>${fmtMoney(escenario.conGastos.uai)}</td><td>${fmtMoney(escenario.sinGastos.uai)}</td></tr>
                <tr><td>ISR</td><td>${fmtMoney(escenario.conGastos.isr)}</td><td>${fmtMoney(escenario.sinGastos.isr)}</td></tr>
                <tr class="subtotal"><td>Utilidad neta</td><td>${fmtMoney(escenario.conGastos.utilidadNeta)}</td><td>${fmtMoney(escenario.sinGastos.utilidadNeta)}</td></tr>
                <tr><td>Depreciación y amortización que se suman en el flujo</td><td>${fmtMoney(escenario.conGastos.depAmort)}</td><td>${fmtMoney(escenario.sinGastos.depAmort)}</td></tr>
                <tr><td>Ajuste neto por capital de trabajo</td><td>${fmtMoney(escenario.conGastos.ajusteCapitalTrabajo)}</td><td>${fmtMoney(escenario.sinGastos.ajusteCapitalTrabajo)}</td></tr>
                <tr class="total"><td>Flujo neto de operación</td><td>${fmtMoney(escenario.conGastos.flujo)}</td><td>${fmtMoney(escenario.sinGastos.flujo)}</td></tr>
            </tbody></table>
        </div>
        <p class="nota-formato">El escenario mantiene iguales las variaciones del capital de trabajo, incluida la del ISR por pagar.
        Sin esos gastos la empresa mostraría ${fmtMoney(escenario.sinGastos.utilidadNeta - escenario.conGastos.utilidadNeta)} más de utilidad
        y pagaría ${fmtMoney(escenario.sinGastos.isr - escenario.conGastos.isr)} más de impuestos.</p>

        <h3>b. Costo de intereses y arrendamientos después de ISR</h3>
        <div class="table-responsive">
            <table><thead><tr><th>Gasto</th><th>Antes de ISR</th><th>Después de ISR</th></tr></thead>
            <tbody>
                <tr><td>Intereses</td><td>${fmtMoney(calcIncomeStatement(appData.accounts, appData.params, 2025).intereses)}</td><td>${fmtMoney(indicators.costoAfterIsr.intereses)}</td></tr>
                <tr><td>Arrendamientos</td><td>${fmtMoney(getAccountValue(appData.accounts, 3, 2025))}</td><td>${fmtMoney(indicators.costoAfterIsr.arrendamientos)}</td></tr>
                <tr class="total"><td>Total</td><td>${fmtMoney(calcIncomeStatement(appData.accounts, appData.params, 2025).intereses + getAccountValue(appData.accounts, 3, 2025))}</td><td>${fmtMoney(indicators.costoAfterIsr.intereses + indicators.costoAfterIsr.arrendamientos)}</td></tr>
            </tbody></table>
        </div>

        <h3>c. Valor en libros, UPA, dividendo y P/U</h3>
        <div class="table-responsive">
            <table><thead><tr><th>Medida</th><th>2024</th><th>2025</th></tr></thead>
            <tbody>
                <tr><td>Valor en libros por acción</td><td>${fmtImporteND(indicators.valoresAccion[2024].valorLibro, indicators.valoresAccion[2024].valorLibroMotivo)}</td><td>${fmtImporteND(indicators.valoresAccion[2025].valorLibro, indicators.valoresAccion[2025].valorLibroMotivo)}</td></tr>
                <tr><td>Utilidad por acción</td><td>${fmtImporteND(indicators.valoresAccion[2024].upa, indicators.valoresAccion[2024].upaMotivo)}</td><td>${fmtImporteND(indicators.valoresAccion[2025].upa, indicators.valoresAccion[2025].upaMotivo)}</td></tr>
                <tr><td>Dividendo por acción</td><td>${fmtImporteND(indicators.valoresAccion[2024].divPorAccion, indicators.valoresAccion[2024].divPorAccionMotivo)}</td><td>${fmtImporteND(indicators.valoresAccion[2025].divPorAccion, indicators.valoresAccion[2025].divPorAccionMotivo)}</td></tr>
                <tr><td>Relación P/U</td><td>${indicators.valoresAccion[2024].pu !== null ? fmtRatio(indicators.valoresAccion[2024].pu) : fmtND(indicators.valoresAccion[2024].puMotivo)}</td><td>${indicators.valoresAccion[2025].pu !== null ? fmtRatio(indicators.valoresAccion[2025].pu) : fmtND(indicators.valoresAccion[2025].puMotivo)}</td></tr>
            </tbody></table>
        </div>

        <h3>d. Conciliación de ventas por producto</h3>
        <div class="table-responsive">
            <table><thead><tr><th>Producto</th><th>Unidades</th><th>Precio</th><th>Venta bruta</th><th>Participación</th></tr></thead>
            <tbody>
                <tr><td>Garrafones</td><td>${fmtNumero(appData.params.productos.garrafones.unidades)}</td><td>${fmtMoney(appData.params.productos.garrafones.precio)}</td><td>${fmtMoney(indicators.ventasProducto.garrafones)}</td><td>${fmtPct(indicators.ventasProducto.participacion.garrafones)}</td></tr>
                <tr><td>Cubetas</td><td>${fmtNumero(appData.params.productos.cubetas.unidades)}</td><td>${fmtMoney(appData.params.productos.cubetas.precio)}</td><td>${fmtMoney(indicators.ventasProducto.cubetas)}</td><td>${fmtPct(indicators.ventasProducto.participacion.cubetas)}</td></tr>
                <tr class="total"><td>Total</td><td colspan="2"></td><td>${fmtMoney(indicators.ventasProducto.total)}</td><td>100.00%</td></tr>
                <tr class="${Math.abs(indicators.ventasProducto.diff) > 0.005 ? 'alert-danger' : 'alert-success'}"><td colspan="3">Diferencia con ventas brutas</td><td>${fmtMoney(indicators.ventasProducto.diff)}</td><td></td></tr>
            </tbody></table>
        </div>

        <h3>e. Utilidad neta frente a flujo de operación</h3>
        <div class="table-responsive">
            <table><thead><tr><th>Año</th><th>Utilidad neta</th><th>Flujo de operación</th><th>Flujo − utilidad</th></tr></thead>
            <tbody>
                <tr><td>2024</td><td>${fmtMoney(indicators.utilidadVsFlujo[2024].utilidad)}</td><td>${fmtMoney(indicators.utilidadVsFlujo[2024].flujo)}</td><td>${fmtMoney(indicators.utilidadVsFlujo[2024].diferencia)}</td></tr>
                <tr><td>2025</td><td>${fmtMoney(indicators.utilidadVsFlujo[2025].utilidad)}</td><td>${fmtMoney(indicators.utilidadVsFlujo[2025].flujo)}</td><td>${fmtMoney(indicators.utilidadVsFlujo[2025].diferencia)}</td></tr>
            </tbody></table>
        </div>
        <h4>Tres mayores ajustes de capital de trabajo, por valor absoluto</h4>
        <div class="table-responsive">
            <table><thead><tr><th>Año</th><th>Ajuste</th><th>Efecto sobre el efectivo</th></tr></thead>
            <tbody>
                ${[2024, 2025].map(y => indicators.utilidadVsFlujo[y].ajustes.slice(0, 3).map((a, i) => `
                    <tr${i === 0 ? '' : ''}><td>${i === 0 ? y : ''}</td><td>${esc(a.nombre)}</td><td>${fmtMoney(a.valor)}</td></tr>`).join('')).join('')}
            </tbody></table>
        </div>

        <h3>f. Du Pont descompuesto</h3>
        <div class="table-responsive">
            <table><thead><tr><th>Factor</th><th>2024</th><th>2025</th></tr></thead>
            <tbody>
                <tr><td>Margen neto, m</td><td>${fmtPct(dupont[2024].m * 100)}</td><td>${fmtPct(dupont[2025].m * 100)}</td></tr>
                <tr><td>Rotación de activos totales, t</td><td>${fmtFactor(dupont[2024].t)}</td><td>${fmtFactor(dupont[2025].t)}</td></tr>
                <tr><td>Deudas / activos, d</td><td>${fmtPct(dupont[2024].d * 100)}</td><td>${fmtPct(dupont[2025].d * 100)}</td></tr>
                <tr><td>Multiplicador del capital, L</td><td>${fmtFactor(dupont[2024].L)}</td><td>${fmtFactor(dupont[2025].L)}</td></tr>
                <tr class="subtotal"><td>ROA</td><td>${fmtPct(dupont[2024].roa * 100)}</td><td>${fmtPct(dupont[2025].roa * 100)}</td></tr>
                <tr class="total"><td>ROE</td><td>${fmtPct(dupont[2024].roe * 100)}</td><td>${fmtPct(dupont[2025].roe * 100)}</td></tr>
            </tbody></table>
        </div>
        <div class="table-responsive">
            <table><thead><tr><th>Cambio atribuido a</th><th>Aporte al ROE</th></tr></thead>
            <tbody>
                <tr><td>Margen</td><td>${fmtPuntos(dupont.aportes.margen)} p.p.</td></tr>
                <tr><td>Rotación de activos</td><td>${fmtPuntos(dupont.aportes.rotacion)} p.p.</td></tr>
                <tr><td>Apalancamiento</td><td>${fmtPuntos(dupont.aportes.apalancamiento)} p.p.</td></tr>
                <tr class="total"><td>Variación total del ROE</td><td>${fmtPuntos(dupont.aportes.total)} p.p.</td></tr>
            </tbody></table>
        </div>

        <h3>g. Costo de la política de crédito</h3>
        <div class="table-responsive">
            <table><thead><tr><th>Concepto</th><th>Valor</th></tr></thead>
            <tbody>
                <tr><td>PPC real</td><td>${indicators.costoCredito.ppcReal !== null ? fmtDays(indicators.costoCredito.ppcReal) : fmtND(indicators.costoCredito.ppcRealMotivo)}</td></tr>
                <tr><td>Cartera a 45 días</td><td>${fmtImporteND(indicators.costoCredito.carteraA45, 'días comerciales en cero')}</td></tr>
                <tr class="total"><td>Capital adicional inmovilizado</td><td>${fmtImporteND(indicators.costoCredito.capitalInmovilizado, 'días comerciales en cero')}</td></tr>
            </tbody></table>
        </div>
    `;
}

document.addEventListener('DOMContentLoaded', init);
