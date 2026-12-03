# Industrias Plásticas Altamira, S.A. — Aplicativo Financiero

Aplicativo web de análisis financiero para el caso de examen parcial n.º 3 de Administración Financiera.

## Tecnología

- HTML5, CSS3 y JavaScript vanilla (sin dependencias de servidor).
- Persistencia local mediante `localStorage`.
- Gráficos nativos con Canvas API.

## Sistema visual

El aplicativo usa una paleta de **un solo azul de marca** (`#2862C7`) más
neutros y cuatro colores de estado. Todos los colores viven en `:root`, en
`css/styles.css`: ningún componente define un color literal, y los gráficos
de canvas leen las mismas variables por `getComputedStyle`. Cambiar la
paleta, por tanto, cambia la interfaz completa de una vez.

| Familia | Uso |
| --- | --- |
| Azul de marca | Columna izquierda, títulos, botones primarios, píldoras activas |
| Neutros | Superficies, bordes, texto secundario |
| Verde / ámbar / rojo | Semáforo: favorable, igual a referencia, desfavorable |

La estructura es de **barra superior + columna de menú a la izquierda**: el
navegador de los ocho módulos vive en una columna azul fija y el contenido
ocupa el resto del ancho. Por debajo de 960 px la columna se convierte en
una tira horizontal desplazable.

La paleta, la escala tipográfica y las medidas de cada componente están
documentadas con su origen en `design/blue-cloud/SPEC.md`, y el sistema
completo de tokens y componentes está en `design/blue-cloud/`.

## Descargas a Excel

La información se puede descargar **por módulo** o **toda junta**:

| Botón | Dónde | Qué genera |
| --- | --- | --- |
| `Descargar <módulo>` | Encabezado de cada módulo | Un libro `.xlsx` con las hojas de ese módulo |
| `Descargar todo` | Barra superior | Un libro `.xlsx` con el resumen y las 23 hojas de los ocho módulos |

El libro se arma sin dependencias externas: `js/excel.js` escribe el paquete
Open XML (un ZIP con las partes XML que Excel espera) y `js/hojas.js`
traduce cada módulo a sus hojas.

| Regla | Por qué |
| --- | --- |
| Los importes se escriben como **números** | La hoja de cálculo puede sumarlos, compararlos y graficarlos; el formato Panamá de la interfaz es visual |
| Los porcentajes llevan el formato nativo de Excel | `0.00%` en la celda, no el signo pegado al texto |
| Cada hoja se arma con el motor, no con la pantalla | Si el profesor edita una cuenta y guarda, el libro sale con las cifras nuevas |
| El balance exporta los años seleccionados en el módulo 3 | Lo que se descarga es lo que se está viendo |

## Formato numérico (Panamá)

Todas las operaciones monetarias del aplicativo siguen una política única,
definida en `js/format.js`:

| Regla | Valor |
| --- | --- |
| Separador de millares | coma (`,`) |
| Separador decimal | punto (`.`) |
| Decimales monetarios | dos (2), siempre |
| Moneda | dólar estadounidense (USD) |

```
1,000.00      10,500.75      125,000.00      1,500,000.99
```

**Los separadores son únicamente visuales.** El valor persistido en
`localStorage` y el que circula por el motor siguen siendo el número sin
separadores; la captura y la importación de CSV convierten el texto en
número al guardar. Un importe que no se puede interpretar aborta la captura
en lugar de almacenarse mal.

El motor además:

- redondea con criterio contable (half-up), no con el redondeo binario de
  `toFixed`;
- registra el ISR al centavo y conserva la precisión del resto de los
  cálculos hasta el momento de mostrarlos;
- trata toda división con un divisor protegido: un divisor en cero produce
  «N/D · <motivo>», nunca `Infinity` ni un semáforo engañoso;
- concilia la caja (saldo inicial + variación de los tres flujos = saldo
  final) y advierte cuando la captura no cuadra.

## Ejecución

### Opción recomendada: `npm run dev`

```bash
npm install
npm run dev
```

Esto inicia el servidor Express con nodemon en http://localhost:8000. El servidor sirve el frontend y expone un endpoint de salud en `/api/health`.

### Producción

```bash
npm start
```

### Opción alternativa: servidor Python

```bash
python3 -m http.server 8000
```

### Opción directa

Abrir `index.html` en cualquier navegador moderno (Chrome, Firefox, Edge).

## Estructura

```
├── index.html          # Barra superior + columna de menú + contenedores
├── css/styles.css      # Tokens de color y estilos de todos los componentes
├── js/
│   ├── format.js       # Política de formato numérico (fuente única de verdad)
│   ├── data.js         # Catálogo de cuentas y parámetros base
│   ├── guia.js         # Razonamiento contable de cada razón (qué mide y por qué)
│   ├── engine.js       # Motor de cálculo financiero
│   ├── analysis.js     # Respuestas a las consignas del parcial
│   ├── charts.js       # Gráficos de canvas (leen los tokens de color)
│   ├── excel.js        # Escritura del libro .xlsx (Open XML) y su descarga
│   ├── hojas.js        # Contenido de cada hoja del libro
│   └── app.js          # Interfaz, navegación y descargas
├── design/blue-cloud/  # Sistema de diseño extraído de una imagen de referencia
│   ├── tokens.css      # Tokens del sistema (color, tipo, espacio, radios)
│   ├── components.css  # Componentes del sistema
│   ├── reference.html  # Reproducción visual de referencia
│   └── SPEC.md         # Especificación con las medidas y su origen
├── tools/
│   └── extract-design.py  # Extractor de sistema visual desde una imagen
├── test/
│   ├── engine.test.js   # Pruebas del motor de cálculo
│   ├── format.test.js   # Pruebas del formato numérico y del parser
│   ├── pdf.test.js      # Los datos del parcial contra el aplicativo
│   ├── excel.test.js    # Pruebas de la descarga a Excel
│   ├── ui.test.js       # Pruebas básicas de interfaz
│   ├── guia.test.js     # Pruebas de la guía de interpretación
│   └── captura.test.js  # Editar, guardar y recalcular, de punta a punta
└── README.md
```

## Módulos

1. **Captura y validación**: edición de los 50 saldos de la balanza y parámetros; alertas de descuadre y asistente de contrapartida.
2. **Estado de resultados**: del cierre 2024 y 2025 con utilidad por acción.
3. **Balance comparativo**: activos, pasivos, capital y conciliación de retenidas. El filtro de presentación decide si los dos ejercicios van **juntos en una tabla comparativa** o **separados en un balance por año**.
4. **Flujo de efectivo**: método indirecto, operación, inversión, financiamiento y flujo libre.
5. **Razones y Du Pont**: 13 razones financieras con semáforo y descomposición Du Pont, con una guía plegable que explica qué mide cada razón, por qué se usa y cómo se lee en el caso.
6. **Análisis horizontal y vertical**: variaciones absolutas, porcentuales y dos gráficos, con el detalle de las 50 cuentas.
7. **Indicadores complementarios**: escudo fiscal, costo después de ISR, P/U, ventas por producto, utilidad vs. flujo, Du Pont y costo del crédito.
8. **Preguntas de análisis**: las siete consignas del parcial (4.1 y 4.2) respondidas con las cifras del aplicativo.

Cada módulo se descarga por separado desde su encabezado, y la barra superior
ofrece el libro completo.

### Flujo de la captura

1. Se escribe el importe en la tabla (acepta `1,234.56`, `1.234,56`, `$1,234.56` y `(1,234.56)` para negativos).
2. **Guardar cambios** persiste el dato como número y reconstruye todos los módulos.
3. Si las cifras dejan de cuadrar, el **asistente de descuadre** propone la cadena exacta de contrapartida —qué cuenta, en qué lado y por cuánto— y una barra rojo/ámbar acompaña al módulo activo.
4. Si se sale del módulo con cambios sin guardar, la aplicación pregunta antes de descartarlos.

## Pruebas

```bash
npm install
npm test              # Motor de cálculo, formato numérico, parcial y Excel
npm run test-ui       # Interfaz con jsdom (requiere el servidor activo)
npm run test-guia     # Guía de interpretación de las razones (requiere el servidor)
npm run test-captura  # Captura: editar, guardar y recalcular (requiere el servidor)
npm run test-all      # Todas las suites
```

`npm run test-ui` carga la aplicación en un navegador sin cabeza, por lo que
necesita el servidor levantado en otra terminal (`npm start`).

## Datos de entrada

Los datos base provienen del caso Altamira (2023-2025). El usuario puede editar cualquier cuenta y recalcular todos los estados en tiempo real.

## Licencia

Proyecto académico — UTP, Licenciatura en Gestión y Desarrollo de Software.
