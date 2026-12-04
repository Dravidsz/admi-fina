# Manual de uso — QBITEC · Aplicativo de análisis financiero

## 1. Inicio rápido

1. Instale las dependencias:
   ```bash
   npm install
   ```
2. Inicie el servidor de desarrollo:
   ```bash
   npm run dev
   ```
3. Abra http://localhost:8000 en su navegador.
4. El menú superior muestra los siete módulos del aplicativo.
5. El caso base del parcial ya está cargado. Cualquier cambio se guarda al presionar **Guardar cambios**.

También puede usar `npm start` para ejecutar sin recarga automática, o `python3 -m http.server 8000` como alternativa.

## 2. Captura y validación

En este módulo se editan:

- Los saldos históricos 2023 y 2024 (columnas de saldo).
- Los movimientos de 2025 en las columnas **Debe** y **Haber**.
- Los parámetros: acciones, ISR, días comerciales, unidades y precios de productos, precio de mercado por acción.

El sistema informa si la balanza 2025 no cuadra, si el balance no cuadra, si el ISR calculado difiere de la cuenta 27, si las ventas por producto no concilian con la cuenta 50 o si la caja no concilia con el flujo de efectivo del año.

### Formato de los importes

Todos los importes se muestran en **formato Panamá**:

| Separador de millares | Separador decimal | Decimales | Moneda |
| --- | --- | --- | --- |
| coma (`,`) | punto (`.`) | dos, siempre | dólar estadounidense (USD) |

```
1,000.00      10,500.75      125,000.00      1,500,000.99
```

El formato es sólo visual: lo que se guarda sigue siendo el número. Puede escribir un importe con o sin separadores (`1,335,000.00`, `1335000`, `1.335.000,00`) y el sistema lo interpreta correctamente. Si un importe no se puede leer, el campo se marca en rojo y **la captura no se guarda**, para no guardar un valor mal interpretado.

En las columnas de 2023 y 2024 un campo vacío significa «el caso no aporta saldo para ese año»; si escribe `0`, se guarda un cero explícito.

### Parámetros con divisor

Las **acciones comunes** y los **días comerciales** no pueden ser cero: si se dejan en cero o se escriben con un valor inválido, el aplicativo conserva el valor anterior e informa del motivo. Lo mismo ocurre con el ISR, que debe estar entre 0 y 100.

### Importar y exportar CSV

- **Exportar CSV** descarga la balanza actual para respaldo o edición externa. Las columnas numéricas se escriben sin separadores para que el archivo siga siendo legible por hoja de cálculo y vuelva a importarse sin pérdida.
- **Importar CSV** carga un archivo con las columnas `id, cuenta, grupo, naturaleza, saldo_2023, saldo_2024, debe_2025, haber_2025`. Acepta importes con o sin separadores y campos entrecomillados. Si alguna fila tiene un importe ilegible, la importación se rechaza completa y se informa de cada fila problemática.

## 3. Estados financieros

Los módulos 2, 3 y 4 muestran:

- **Estado de resultados** 2024 y 2025, con ventas netas, costos, gastos, UAII, UAI, ISR y utilidad neta.
- **Balance general** comparativo, activos, pasivos, capital contable y conciliación de utilidades retenidas.
- **Flujo de efectivo** por el método indirecto: operación, inversión, financiamiento, variación de caja y flujo libre.

## 4. Descargar la información (Excel)

La información se puede bajar **por módulo** o **toda junta**:

| Botón | Dónde está | Qué descarga |
| --- | --- | --- |
| **Descargar &lt;módulo&gt;** | En el encabezado de cada módulo | Un libro `.xlsx` con las hojas de ese módulo |
| **Descargar todo** | En la barra superior, arriba a la derecha | Un libro `.xlsx` con el resumen y las hojas de los ocho módulos |

Un aviso en la esquina inferior derecha confirma la descarga.

El archivo es un libro de Excel real (`.xlsx`), no un texto con la extensión cambiada:

- Los importes se escriben como **números**, sin los separadores del formato Panamá: la hoja de cálculo puede sumarlos, compararlos y graficarlos.
- Las razones que son porcentaje llevan el formato nativo de Excel (`0.00%`); las variaciones y participaciones van como número en puntos porcentuales, con el rótulo de la columna.
- Un valor que no se puede calcular aparece como `N/D`, con el motivo.

### Qué trae cada hoja

| Módulo | Hojas del libro |
| --- | --- |
| 1. Captura y validación | Balanza de cuentas (las 50 cuentas) con saldos 2023 y 2024, Debe y Haber 2025, y el control de cuadre |
| 2. Estado de resultados | Estado comparativo 2024-2025 con Δ USD, Δ % y participación sobre las ventas netas |
| 3. Balance comparativo | Balance por ejercicio con la conciliación de utilidades retenidas |
| 4. Flujo de efectivo | Método indirecto: operación, inversión, financiamiento, caja y flujo libre |
| 5. Razones y Du Pont | Las 13 razones con fórmula, referencia de industria y semáforo, el Du Pont y la guía de interpretación |
| 6. Análisis horizontal y vertical | Tres hojas: resultado H y V, balance H y V y el detalle de las 50 cuentas |
| 7. Indicadores complementarios | Siete hojas: escudo fiscal, costo tras ISR, valor en libros y P/U, ventas por producto, utilidad vs. flujo, Du Pont y costo del crédito |
| 8. Preguntas de análisis | Una hoja por consigna, con el enunciado, la respuesta, los puntos clave y las cifras de respaldo |

El balance exporta **los años que tenga seleccionados** en el módulo 3; el libro completo trae los tres ejercicios (2023, 2024 y 2025).

Las hojas se arman con los resultados del motor en el momento de la descarga: si edita una cuenta y guarda, el libro sale con las cifras nuevas.

## 5. Razones financieras

El módulo 5 calcula las 13 razones del caso, las compara con el promedio de la industria y usa semáforos:

- 🟢 Favorable
- 🟡 Igual a referencia
- 🔴 Desfavorable

También descompone el ROE con el sistema Du Pont y muestra el aporte de margen, rotación y apalancamiento.

### Guía de interpretación

Debajo de la tabla de razones, el bloque **Guía de interpretación de las razones** explica, para cada una de las 13:

| Elemento | Qué contiene |
| --- | --- |
| Fórmula | El cociente tal como se calcula en el parcial. |
| Qué mide | La magnitud económica que resume la razón. |
| Por qué se usa | El razonamiento contable: qué pregunta responde y para qué sirve en el análisis. |
| Lectura en el caso | La lectura redactada con las cifras actuales del aplicativo. |

El bloque es plegable (clic en el título) y se imprime desplegado. La lectura del caso **no es un texto fijo**: si se modifica una cuenta, la lectura se rehace con los valores nuevos.

Las cuatro categorías contables que agrupan las razones son **rentabilidad**, **utilización de activos**, **liquidez** y **utilización de deudas**, y cada una se presenta con su descripción y sus razones.

## 6. Análisis horizontal y vertical

El módulo 6 presenta:

- Cambios absolutos y porcentuales del estado de resultados y el balance.
- Detalle de los doce gastos de operación por cuenta.
- Participación de cada partida sobre ventas netas o activo total.
- Dos gráficos de barras: cambio porcentual clave y estructura de financiamiento.

Cuando la base de una comparación es cero, el porcentaje se presenta como «N/D» y se mantiene el cambio absoluto.

## 7. Indicadores complementarios

El módulo 7 resuelve los literales a–g:

- Escudo fiscal de depreciación y amortización.
- Costo de intereses y arrendamientos después de ISR.
- Valor en libros, UPA, dividendo por acción y relación P/U.
- Conciliación de ventas por producto.
- Utilidad neta frente a flujo de operación.
- Descomposición Du Pont.
- Costo de la política de crédito.

Si un indicador no es calculable (por ejemplo, la relación P/U sin precio de mercado), se presenta como «N/D» seguido del motivo.

## 8. Preguntas de análisis (ronda de sustentación)

El módulo 8 responde las **siete consignas del parcial** con las cifras que produce el aplicativo:

| Consigna | Tema | Módulo relacionado |
| --- | --- | --- |
| 4.1.a | Compra de maquinaria, préstamos y dividendos | 4. Flujo de efectivo |
| 4.1.b | Valor en libros de terrenos y edificios | 3. Balance |
| 4.1.c | Utilidad neta, flujo de operación y caída de caja | 4. Flujo de efectivo |
| 4.2.a | Las cuatro categorías y el deterioro principal | 5. Razones y Du Pont |
| 4.2.b | Calidad de las utilidades | 5. Razones y Du Pont |
| 4.2.c | Decisión del banco sobre la línea de crédito | 7. Indicadores |
| 4.2.d | Du Pont, caída del ROE y medidas correctivas | 5. Razones y Du Pont |

Cada consigna muestra el enunciado, la respuesta redactada, los **puntos clave para la sustentación** y la tabla de cifras de respaldo.

Las respuestas **no son un texto fijo**: se redactan con los resultados del aplicativo. Si el profesor cambia una cuenta, cambian las cifras, el diagnóstico y hasta la conclusión (por ejemplo, si la cobertura de intereses deja de superar 1.00, la respuesta al banco cambia de «renovaríamos de forma condicionada» a «no renovaríamos automáticamente»).

- Seleccione una consigna con los botones superiores para repasarla en la ronda de preguntas.
- Pulse **Ver módulo X** para saltar al estado que sustenta la respuesta.
- Use **Todas** e imprima la sección para dejar el informe en papel.

## 9. Restaurar caso base

Para volver a los datos originales del parcial, use el botón **Restaurar caso base** en el módulo de captura. Esta acción elimina los cambios guardados en el navegador.

## 10. Sustentación

Durante la sustentación puede:

1. Mostrar el caso base en cualquier módulo.
2. Modificar una cuenta en Captura y explicar el efecto esperado.
3. Verificar inmediatamente el cambio en estados, razones e indicadores.
4. Abrir **Preguntas de análisis** y repasar la consigna que el profesor seleccione.
5. Restaurar el caso base para la siguiente demostración.

## 11. Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| Alerta de balanza descuadrada | Debe ≠ Haber en 2025 | Revisar el lado contable de la cuenta editada y su contrapartida. |
| Alerta de balance descuadrado | Activos ≠ Pasivos + Capital | Verificar cuentas de activo, pasivo, capital y retenidas. |
| Alerta de caja descuadrada | La caja capturada no corresponde a los flujos del año | Revisar la captura de caja y bancos de 2025. |
| ISR difiere de cuenta 27 | Cambio en UAI no reflejado en la cuenta 27 | Ajustar la cuenta 27 al 25 % de la UAI. |
| Ventas por producto difieren | Unidades o precios incorrectos | Revisar parámetros de productos. |
| Un campo de importe aparece en rojo | El texto escrito no es un número | Escribir el importe con coma de millares y punto decimal, o sin separadores. |
| Un indicador aparece como «N/D» | El divisor es cero (acciones, días comerciales, intereses) | Corregir el parámetro o la cuenta que deja el divisor en cero. |
| El aviso dice que no se pudo generar el archivo de Excel | El navegador no pudo construir el libro | Actualizar el navegador; como alternativa, imprimir el módulo con Ctrl+P y guardarlo como PDF. |
