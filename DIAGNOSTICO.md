# Diagnóstico inicial y plan de implementación

## Alcance

Este documento responde al análisis inicial solicitado para el diagnóstico financiero
de Industrias Plásticas Altamira, S.A. No propone cambios de código en esta etapa:
describe el estado observado, identifica riesgos y ordena el trabajo posterior.

## Estado actual

El repositorio contiene una aplicación web en JavaScript vanilla, HTML y CSS, con
Express como servidor estático (`server.js`). La ejecución y las pruebas declaradas
están definidas en `package.json`; no existe un script de lint.

La entrada principal (`index.html:15-36`) ya expone los siete módulos requeridos:

1. Captura y validación.
2. Estado de resultados.
3. Balance comparativo.
4. Flujo de efectivo.
5. Razones y Du Pont.
6. Análisis horizontal y vertical.
7. Indicadores complementarios.

`js/data.js:1-107` contiene las 50 cuentas, los movimientos de 2025, parámetros
del caso, referencias de la industria y persistencia en `localStorage`. El motor
central (`js/engine.js:41-470`) separa los cálculos de resultados, balance, flujo
de efectivo, razones, Du Pont, indicadores y validaciones. La interfaz los consume
en `js/app.js:53-589`; los dos gráficos se generan con Canvas en `js/charts.js`.

La documentación funcional ya disponible es:

- `README.md`: instalación, estructura, módulos y comandos.
- `MANUAL.md`: operación, importación/exportación, validaciones y sustentación.
- `INFORME_EJECUTIVO.md`: diagnóstico financiero y respuestas al caso.
- `Altamira_parcial_resuelto_y_especificacion.md`: fórmulas, datos, requisitos y
  pruebas de aceptación del parcial.

## Mapa de requisitos y cobertura

| Requisito | Implementación actual | Evidencia |
| --- | --- | --- |
| Balanza de 50 cuentas y parámetros editables | Tabla de captura, guardado/restauración y CSV | `data.js:1-107`, `app.js:53-245` |
| Estado de resultados 2024/2025 | Cálculo de ventas, costos, gastos, ISR y utilidad | `engine.js:41-106`, `app.js:246-282` |
| Balance comparativo | Activos, pasivos, capital y retenidas | `engine.js:107-180`, `app.js:283-321` |
| Flujo de efectivo | Método indirecto, inversión, financiamiento y flujo libre | `engine.js:181-298`, `app.js:322-371` |
| 13 razones y Du Pont | Referencias, semáforo y aportes al ROE | `engine.js:299-376`, `app.js:372-449` |
| Horizontal/vertical y gráficos | Variaciones, porcentajes y dos gráficos dinámicos | `app.js:450-522`, `charts.js:1-115` |
| Indicadores a–g | Escudo fiscal, costos, acciones, ventas, flujo, Du Pont y crédito | `engine.js:377-438`, `app.js:523-589` |
| Controles de consistencia | Balanza, balance, ISR, ventas y caja | `engine.js:439-470` |

Por tanto, el alcance funcional principal ya está implementado. El trabajo
posterior debe enfocarse en verificación, correcciones puntuales que revelen las
pruebas y documentación, no en crear nuevamente los siete módulos.

## Resultados de la revisión inicial

### Cálculos

`npm test` pasa el caso base y las simulaciones incluidas en
`test/engine.test.js`. Las comprobaciones cubren, entre otros, utilidad neta
2024/2025, balance cuadrado, flujo libre, caja final, razones, Du Pont, escudo
fiscal, conciliación de ventas y alertas por descuadre.

### Interfaz

`npm run test-ui` requiere que estén instaladas las dependencias y que el servidor
esté disponible en `localhost:8000`, porque `test/ui.test.js` carga los scripts
desde esa URL. Con `npm install` y `npm start` activos, la prueba UI pasa: verifica
los siete botones, el módulo inicial, navegación a resultados, razones, análisis e
indicadores.

### Riesgos y vacíos

1. La prueba UI falla de forma poco diagnóstica si no se inicia el servidor; el
   procedimiento debe quedar explícito en CI o en la documentación.
2. No hay lint ni pruebas automatizadas para importación/exportación CSV,
   persistencia/restauración, edición de parámetros o los casos de división por
   cero descritos en la especificación.
3. Los precios de mercado están vacíos por diseño; P/U debe permanecer como
   `N/D` hasta que el usuario ingrese esos datos (`data.js:65-66`,
   `app.js:548-556`).
4. La revisión de dependencias después de instalar reportó dos vulnerabilidades
   moderadas transitorias/de desarrollo. Antes de actualizar versiones se debe
   confirmar compatibilidad y revisar el árbol con `npm audit`; no se debe aplicar
   una actualización mayor sin necesidad funcional.
5. Los gráficos dependen de dimensiones del contenedor y del contexto Canvas;
   requieren una comprobación manual en navegador además de la prueba DOM.

## Plan de implementación posterior

### Fase 1 — Línea base reproducible

1. Ejecutar `npm install`.
2. Ejecutar `npm test`.
3. Iniciar `npm start` y, en otra terminal, ejecutar `npm run test-ui`.
4. Abrir la aplicación y confirmar que `/api/health` responde correctamente.
5. Registrar cualquier diferencia entre los valores del caso y los valores
   renderizados antes de modificar código.

### Fase 2 — Verificación por requisito

1. Probar captura, guardado, restauración y CSV con una copia del caso base.
2. Repetir las simulaciones de descuadre, cobro e intereses ya presentes en
   `test/engine.test.js`.
3. Comprobar manualmente los siete módulos y que una edición se propaga a tablas,
   alertas, razones e indicadores.
4. Revisar los dos gráficos con valores positivos y negativos y al cambiar una
   cuenta.
5. Verificar límites: divisor cero, precio de mercado vacío, archivo CSV inválido,
   cuenta ausente/repetida y balanza descuadrada.

### Fase 3 — Correcciones mínimas

Aplicar únicamente los cambios que fallen en la fase 2. Cada corrección debe
acompañarse de una prueba enfocada en el comportamiento descubierto; no se deben
reescribir módulos que ya pasan la línea base.

### Fase 4 — Entrega

1. Repetir `npm test` y `npm run test-ui` con servidor activo.
2. Revisar manualmente el flujo completo y restaurar el caso base.
3. Confirmar que `README.md`, `MANUAL.md` e `INFORME_EJECUTIVO.md` reflejan el
   comportamiento real.
4. Ejecutar la revisión de seguridad sobre los archivos modificados y comprobar
   que no se incluyan dependencias, credenciales ni artefactos generados.

## Criterio de finalización

El proyecto estará listo cuando los siete módulos del menú funcionen con los datos
base, los controles de balanza/balance/ISR/ventas/caja sean visibles, los valores
del caso coincidan con las pruebas, las ediciones se propaguen sin recargar la
página y las pruebas de motor y UI pasen siguiendo el procedimiento documentado.
