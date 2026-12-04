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

// jsdom no implementa TextEncoder (es una API de navegador, no del lenguaje):
// se le provee para que el generador de Excel funcione en las pruebas.
window.TextEncoder = TextEncoder;

// Esperar a que los scripts se carguen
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

    // Verificar menú
    const menuButtons = document.querySelectorAll('#main-menu button');
    check(menuButtons.length === 10, 'Hay 10 botones de menú');

    // Verificar módulo inicial
    const app = document.getElementById('app');
    check(app, 'Contenedor app existe');
    check(app.querySelector('h2'), 'Módulo inicial renderizado');
    check(app.innerHTML.includes('Captura y validación'), 'Módulo inicial es Captura');

    // ── Captura: el formato visual no altera el valor almacenado ────────
    const inputCxc = document.querySelector('#accounts-body input[data-id="10"][data-side="debe"]');
    check(inputCxc && inputCxc.value === '1,335,000.00', 'El campo muestra el importe en formato Panamá');
    check(inputCxc && inputCxc.type === 'text', 'El campo de captura es de texto (control del formato)');

    if (inputCxc) {
        inputCxc.value = '1,500,000.75';
        document.getElementById('save-capture').click();
        const guardado = JSON.parse(window.localStorage.getItem('altamira_data'));
        const cxc = guardado.accounts.find(a => a.id === 10);
        check(cxc.debe_2025 === 1500000.75, 'El valor almacenado es el número sin separadores');
        check(typeof cxc.debe_2025 === 'number', 'El dato almacenado conserva el tipo numérico');
    }

    // Un cero explícito se conserva como cero, no como campo vacío.
    const inputCaja = document.querySelector('#accounts-body input[data-id="5"][data-side="debe"]');
    if (inputCaja) {
        inputCaja.value = '0';
        document.getElementById('save-capture').click();
        const guardado = JSON.parse(window.localStorage.getItem('altamira_data'));
        check(guardado.accounts.find(a => a.id === 5).debe_2025 === 0, 'Un cero explícito se guarda como 0');
    }

    // Un importe con formato europeo se interpreta correctamente.
    const inputVentas = document.querySelector('#accounts-body input[data-id="50"][data-side="haber"]');
    if (inputVentas) {
        inputVentas.value = '9.540.000,50';
        document.getElementById('save-capture').click();
        const guardado = JSON.parse(window.localStorage.getItem('altamira_data'));
        check(guardado.accounts.find(a => a.id === 50).haber_2025 === 9540000.5, 'El formato europeo se interpreta sin truncar el importe');
    }

    // Un importe ilegible no se guarda: la captura se rechaza.
    if (inputVentas) {
        const inputVentas2 = document.querySelector('#accounts-body input[data-id="50"][data-side="haber"]');
        inputVentas2.value = 'abc';
        window.alert = () => {};
        document.getElementById('save-capture').click();
        const guardado = JSON.parse(window.localStorage.getItem('altamira_data'));
        check(guardado.accounts.find(a => a.id === 50).haber_2025 === 9540000.5, 'Un importe inválido no altera lo guardado');
    }

    // Simular navegación a Estado de resultados
    const incomeBtn = document.querySelector('[data-module="income"]');
    if (incomeBtn) {
        incomeBtn.click();
        check(app.innerHTML.includes('Estado de resultados'), 'Navegación a Estado de resultados funciona');
        check(app.innerHTML.includes('8,575,000.00'), 'Ventas netas 2024 con dos decimales');
        check(app.innerHTML.includes('9,311,000.50'), 'Ventas netas 2025 con dos decimales');
    }

    // Simular navegación a Razones
    const ratiosBtn = document.querySelector('[data-module="ratios"]');
    if (ratiosBtn) {
        ratiosBtn.click();
        check(app.innerHTML.includes('Razones financieras'), 'Navegación a Razones funciona');
        check(app.innerHTML.includes('Margen de utilidad'), 'Tabla de razones renderizada');
    }

    // Simular navegación a Análisis
    const analysisBtn = document.querySelector('[data-module="analysis"]');
    if (analysisBtn) {
        analysisBtn.click();
        check(app.innerHTML.includes('Análisis horizontal'), 'Navegación a Análisis funciona');
    }

    // Simular navegación a Indicadores
    const indicatorsBtn = document.querySelector('[data-module="indicators"]');
    if (indicatorsBtn) {
        indicatorsBtn.click();
        check(app.innerHTML.includes('Indicadores complementarios'), 'Navegación a Indicadores funciona');
        check(app.innerHTML.includes('Escudo fiscal'), 'Escudo fiscal renderizado');
    }

    // ── Módulo 8: preguntas de análisis ────────────────────────────────
    // Se restaura el caso base (las pruebas de captura alteraron una venta)
    // para comprobar las respuestas con las cifras originales del parcial.
    window.confirm = () => true;
    document.querySelector('[data-module="capture"]').click();
    const resetBtn = document.getElementById('reset-capture');
    if (resetBtn) resetBtn.click();

    const questionsBtn = document.querySelector('[data-module="questions"]');
    if (questionsBtn) {
        questionsBtn.click();
        check(app.innerHTML.includes('Preguntas de análisis'), 'Navegación a Preguntas de análisis funciona');
        check(app.querySelectorAll('.pregunta-card').length === 7, 'Las 7 consignas del parcial están respondidas');

        const texto = app.textContent;
        check(texto.includes('actividades de inversión') && texto.includes('actividades de financiamiento'),
            '4.1.a: identifica inversión y financiamiento');
        check(texto.includes('−USD 669,500.00'), '4.1.a: flujo libre de 2025 con el signo correcto');
        check(texto.includes('USD 775,000.00'), '4.1.a: compra de activos fijos de 2025');
        check(texto.includes('avalúo'), '4.1.b: limitación ante el banco');
        check(texto.includes('criterio del devengo'), '4.1.c: explicación del criterio del devengo');
        check(texto.includes('Rentabilidad'), '4.2.a: categorías de razones');
        check(texto.includes('baja calidad'), '4.2.b: calidad de las utilidades');
        check(texto.includes('Renovaríamos'), '4.2.c: decisión del banco');
        check(texto.includes('Du Pont') || texto.includes('apalancamiento'),
            '4.2.d: descomposición Du Pont');

        // Selección de una consigna aislada
        const pill = document.querySelector('[data-preg="4.2.b"]');
        if (pill) {
            pill.click();
            check(app.querySelectorAll('.pregunta-card').length === 1, 'El filtro muestra una sola consigna');
            check(app.textContent.includes('Calidad de las utilidades'), 'La consigna seleccionada es la correcta');
            document.querySelector('[data-preg="todas"]').click();
            check(app.querySelectorAll('.pregunta-card').length === 7, 'La vista «Todas» restaura las 7 consignas');
        }
    }

    // ── Módulo 3: el filtro de presentación separa o junta los años ────
    // Se comprueba con el caso base restaurado arriba.
    const balanceBtn = document.querySelector('[data-module="balance"]');
    if (balanceBtn) {
        balanceBtn.click();
        check(app.innerHTML.includes('Balance general comparativo'),
            'El balance abre en la vista comparativa');
        check(app.querySelectorAll('.balance-years').length === 0,
            'La vista comparativa mantiene los años en una sola tabla');

        const vistaAnios = document.querySelector('[data-vista="anios"]');
        if (vistaAnios) {
            vistaAnios.click();
            const tarjetas = app.querySelectorAll('.balance-year');
            check(tarjetas.length === 2, 'La vista por años muestra un balance por ejercicio');
            check(app.innerHTML.includes('Balance general por años'),
                'El título acompaña al filtro');
            if (tarjetas.length === 2) {
                check(tarjetas[0].textContent.includes('2024') &&
                      tarjetas[0].textContent.includes('6,985,250.00'),
                    'El primer balance conserva el importe de 2024');
                check(tarjetas[1].textContent.includes('2025') &&
                      tarjetas[1].textContent.includes('7,793,750.00'),
                    'El segundo balance conserva el importe de 2025');
                check(tarjetas[0].textContent.includes('Total activos'),
                    'Cada balance por año trae sus partidas');
            }

            const vistaComparativa = document.querySelector('[data-vista="comparativo"]');
            if (vistaComparativa) {
                vistaComparativa.click();
                check(app.querySelectorAll('.balance-year').length === 0,
                    'El filtro devuelve los años a una sola tabla');
                check(app.innerHTML.includes('Balance general comparativo'),
                    'El título vuelve a la vista comparativa');
            }
        }
    }

    // ── Módulo 3: filtro por año y control de cuadre ─────────────────────
    {
        const pill2023 = document.querySelector('[data-anio="2023"]');
        if (pill2023) {
            pill2023.click();
            check(app.textContent.includes('Balance 2023'),
                'El filtro de ejercicios muestra el balance de 2023');
            check(app.textContent.includes('cuadrado'),
                'El control de cuadre dice si el balance cuadra');
            check(app.textContent.includes('6,731,000.00'),
                'El balance de 2023 conserva el total de activos del caso');
            check(app.querySelectorAll('.control--ok').length >= 1,
                'El control de cuadre marca el ejercicio como cuadrado');

            const pillTodos = document.querySelector('[data-anios="todos"]');
            if (pillTodos) {
                pillTodos.click();
                const cabeceras = app.querySelectorAll('table thead th');
                check(cabeceras.length === 4,
                    'La vista comparativa muestra los tres ejercicios');
                check(app.textContent.includes('Balance 2023') && app.textContent.includes('Balance 2025'),
                    'El control de cuadre revisa los tres años');

                // Se vuelve al par de años del caso.
                document.querySelector('[data-anio="2023"]').click();
                check(app.querySelectorAll('table thead th').length === 3,
                    'Quitar un año devuelve la tabla a dos ejercicios');
            }
        }
    }

    // ── Módulo 1: alta y baja de cuentas y grupos ────────────────────────
    window.confirm = () => true;
    window.alert = () => {};
    {
        document.querySelector('[data-module="capture"]').click();
        const filasAntes = document.querySelectorAll('#accounts-body tr').length;

        document.getElementById('new-account').click();
        check(!!document.getElementById('new-acc-nombre'),
            'El formulario de alta de cuenta se abre');

        document.getElementById('new-acc-nombre').value = 'Warrants por cobrar';
        document.getElementById('new-acc-grupo').value = 'activo_corriente';
        document.getElementById('new-acc-linea').value = 'cxc';
        document.getElementById('new-acc-s24').value = '10,000.00';
        document.getElementById('add-account').click();

        const filas = [...document.querySelectorAll('#accounts-body tr')];
        check(filas.length === filasAntes + 1, 'La cuenta nueva aparece en la tabla');
        const nueva = filas.find(tr => tr.textContent.includes('Warrants por cobrar'));
        check(!!nueva, 'La cuenta nueva está en la captura');
        check(nueva && nueva.textContent.includes('51'),
            'La cuenta nueva recibe el id del último id creado más uno');

        // La cuenta nueva suma en su línea: las cuentas por cobrar netas de
        // 2024 pasan de 1,028,000.00 a 1,038,000.00.
        document.querySelector('[data-module="balance"]').click();
        check(app.innerHTML.includes('1,038,000.00'),
            'La cuenta nueva suma en la partida que declara su línea');

        // Y se puede borrar.
        document.querySelector('[data-module="capture"]').click();
        const botonBorrar = [...document.querySelectorAll('#accounts-body tr')]
            .find(tr => tr.textContent.includes('Warrants por cobrar'))
            .querySelector('[data-borrar]');
        botonBorrar.click();
        check(document.querySelectorAll('#accounts-body tr').length === filasAntes,
            'La cuenta borrada sale de la captura');

        // Grupos: alta con id derivado del nombre.
        document.getElementById('manage-groups').click();
        check(app.textContent.includes('Grupos de cuentas'),
            'El panel de grupos se abre');
        document.getElementById('new-grupo-nombre').value = 'Inversiones a corto plazo';
        document.getElementById('add-group').click();
        check(app.textContent.includes('inversiones_a_corto_plazo'),
            'El grupo nuevo se agrega con el id derivado de su nombre');
    }

    // ── El balance avisa cuando deja de cuadrar ─────────────────────────
    {
        document.querySelector('[data-module="capture"]').click();
        const ventas = document.querySelector('#accounts-body input[data-id="50"][data-year="2024"]');
        ventas.value = '9,000,000.00';
        document.getElementById('save-capture').click();

        document.querySelector('[data-module="balance"]').click();
        check(app.textContent.includes('descuadrado'),
            'El control de cuadre avisa del descuadre del ejercicio');
        // Subir las ventas 2024 en 250,000 eleva la utilidad neta en
        // 187,500 (250,000 menos el ISR de 62,500) y con ella las
        // utilidades retenidas: el balance descuadra en esa diferencia.
        check(app.textContent.includes('187,500.00'),
            'El control de cuadre dice en cuánto se descuadra');
        check(app.querySelectorAll('.control--error').length >= 1,
            'El renglón de diferencia marca el ejercicio descuadrado');
    }

    // ── Descargas: por módulo y global ───────────────────────────────────
    {
        // La descarga global vive en la barra superior.
        const botonTodo = document.getElementById('descargar-todo');
        check(!!botonTodo, 'La barra superior tiene el botón «Descargar todo»');

        // Cada módulo ofrece la descarga de sus propias hojas.
        const modulos = ['capture', 'income', 'balance', 'cashflow',
            'ratios', 'analysis', 'indicators', 'questions'];
        let conBoton = 0;
        modulos.forEach(modulo => {
            document.querySelector(`[data-module="${modulo}"]`).click();
            const boton = app.querySelector('.btn-descargar');
            if (boton) conBoton++;
        });
        check(conBoton === modulos.length,
            `Los ${modulos.length} módulos ofrecen su propia descarga (hay ${conBoton})`);

        // El botón nombra el módulo que se descarga.
        document.querySelector('[data-module="analysis"]').click();
        const botonAnalisis = app.querySelector('.btn-descargar');
        check(!!botonAnalisis && botonAnalisis.textContent.includes('Análisis horizontal y vertical'),
            'El botón de descarga nombra el módulo que baja');

        // Pulsarlo arma el libro y avisa: en el navegador sin archivo se
        // comprueba que no se rompa y que quede el aviso de descarga.
        let descargado = null;
        window.URL.createObjectURL = (blob) => { descargado = blob; return 'blob:prueba'; };
        window.URL.revokeObjectURL = () => {};        if (botonAnalisis) {
            botonAnalisis.click();
            check(descargado !== null, 'El botón de descarga genera el archivo');
            check(!!document.querySelector('.toast'), 'La descarga deja un aviso en pantalla');
            check(document.querySelector('.toast').textContent.includes('Análisis'),
                'El aviso dice qué módulo se descargó');
        }

        // Y la descarga global produce un único libro con todos los módulos.
        descargado = null;
        const botonGlobal = document.getElementById('descargar-todo');
        if (botonGlobal) {
            botonGlobal.click();
            check(descargado !== null, 'La descarga global genera el archivo');
            check(document.querySelector('.toast').textContent.includes('completo'),
                'El aviso dice que se descargó el libro completo');
        }

        // El balance exporta los años que el módulo 3 tiene seleccionados;
        // el libro completo, los tres ejercicios del caso.
        const ctxSeleccion = window.contextoExport();
        check(ctxSeleccion.aniosBalance.join(',') === '2024,2025',
            'El balance se exporta con los años seleccionados en el módulo 3');
        const ctxCompleto = window.contextoExport([2023, 2024, 2025]);
        check(ctxCompleto.aniosBalance.join(',') === '2023,2024,2025',
            'El libro completo trae los tres ejercicios');
    }

    console.log('\nPruebas de UI completadas.');
    process.exit(exitCode);
}, 1000);
