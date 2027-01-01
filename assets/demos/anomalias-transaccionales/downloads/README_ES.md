# Detección de anomalías transaccionales mediante análisis de grafos temporales

[English](README.en.md)

**Trama** es un caso académico interactivo sobre una plataforma de pagos ficticia, Nácar Pagos. Todas las cuentas, los nombres, los saldos y las transferencias son **sintéticos**. Cada sesión nueva genera un flujo diferente: cambian las conexiones, los importes, los horarios y los patrones. Las alertas se calculan sobre las transferencias que van entrando en la simulación.

## Pregunta de negocio

¿Qué operaciones merece la pena revisar cuando los importes individuales no describen cómo circula el dinero entre varias cuentas? ¿Cuántas alertas adicionales corresponden a patrones inyectados y cuántas afectan a actividad legítima del experimento?

Se comparan tres detectores deterministas: una regla sobre el importe de cada transferencia, el grafo temporal original y un método contextual que trabaja en dos escalas. Son reglas interpretables; no hay un modelo de aprendizaje automático entrenado ni probabilidades de fraude calibradas.

El método contextual busca ciclos cronológicos con importes comparables y secuencias de concentración seguidas de dispersión con volúmenes de entrada y salida comparables. Usa una ventana corta y otra tres veces mayor para los ciclos; con la configuración inicial son 20 y 60 minutos. Los perfiles y las reglas exactas están en [el método](docs/methodology.md). Los dos detectores originales se conservan para medir qué cambia.

## Cómo usar la demo

1. Pulsa **Iniciar transacciones** para comenzar una sesión aleatoria. **Nueva simulación** prepara otro flujo; pausar y continuar conserva el que ya estás investigando.
2. Pausa o avanza una operación para seguir el dinero. **Siguiente alerta** busca la próxima señal del método y la configuración actuales, avanza hasta la operación que la completa y deja la reproducción en pausa. También puedes retroceder: el estado se reconstruye con el prefijo observado.
3. Abre una alerta. La explicación incluye los criterios, las escalas y las transferencias que la activaron. **Reproducir evidencia** muestra sus pasos originales sin añadir operaciones ni cambiar los saldos.
4. Cambia el método, la sensibilidad o la ventana temporal. El motor vuelve a evaluar exclusivamente las operaciones que ya se han mostrado.
5. Revisa la comparación y las etiquetas sintéticas para comprobar aciertos, falsas alertas y omisiones. Descarga la evidencia desde la aplicación.

Cada sesión muestra su semilla. Introducirla de nuevo permite reconstruir las mismas transferencias para investigar un resultado. El modo **Caso de referencia** conserva por separado la secuencia académica de 146 transferencias utilizada en las tablas y figuras. Volver al inicio de una sesión reproduce esa sesión; crear otra genera datos nuevos.

La sensibilidad cambia parámetros experimentales. Ningún importe o ventana representa un umbral normativo. Una cuenta con muchas conexiones no se interpreta por sí sola como una anomalía. La prioridad alta o media es un orden de revisión, no una probabilidad de fraude.

La red anima la salida, el recorrido y la llegada del mismo evento ya contabilizado. El seguimiento de cámara es opcional. Pausar congela el movimiento y rebobinar elimina las animaciones del estado anterior. El [diseño visual](docs/visual_design.md) explica cómo se representa el dinero sin contarlo dos veces.

La vista inicial da prioridad a la red y a sus controles. Las conexiones de contexto repetidas se agrupan por pareja dirigida; cada grupo conserva sus identificadores, su número de operaciones y su importe acumulado. La evidencia seleccionada mantiene sus pasos individuales. **Solo evidencia** cambia el dibujo, no los datos observados, los saldos o los archivos exportados. El inspector presenta primero una conclusión breve y permite desplegar los criterios completos del detector.

## Datos y trazabilidad

El generador de sesiones está en [web/stochastic.mjs](web/stochastic.mjs); el [protocolo de sesiones](docs/stochastic_sessions.md) documenta sus supuestos. El generador de referencia se conserva en [web/engine.mjs](web/engine.mjs), con semilla `20261113`. El navegador obtiene una semilla nueva para cada sesión aleatoria. Los importes se almacenan como centavos enteros de USD; los saldos se concilian exactamente después de cada transferencia. La red es cerrada: los movimientos cambian la distribución del dinero, no su total.

Las etiquetas de evaluación se guardan aparte, en `truth`. Los detectores no las leen y tampoco usan los nombres, las coordenadas o la descripción de una cuenta para decidir. La animación representa eventos calculados por el motor; las alertas no están precargadas en la interfaz.

El conjunto incluye actividad ordinaria, patrones inyectados y actividad legítima que puede generar falsos positivos. Los patrones se diseñaron para este ejercicio. La evaluación mide su recuperación en estos datos sintéticos, no la capacidad de detectar conductas reales.

Los archivos siguientes corresponden al **caso de referencia**, no a la sesión aleatoria que esté abierta en el navegador. Los botones CSV/JSON/SVG de la demo exportan el estado y la semilla de esa sesión actual.

Resultados de referencia regenerables:

- `outputs/data/scenario.synthetic.json`: cuentas, transferencias y etiquetas separadas.
- `outputs/data/transactions.synthetic.csv`: transferencias y etiquetas de evaluación explícitas.
- `outputs/data/alerts.synthetic.csv`: alertas con evidencia.
- `outputs/analysis/report.synthetic.json`: métricas y comparación calculadas.
- `dist/informe.synthetic.html`: informe legible con resultados del motor.
- `dist/comparacion.synthetic.svg`: figura comparativa exportable.

El [método](docs/methodology.md) documenta las reglas, las unidades de evaluación y las limitaciones. El informe es la referencia para las cifras: no se escriben mejoras estimadas a mano.

El generador aleatorio no utiliza las etiquetas para decidir cuándo alertar, ni descarta una sesión porque tenga resultados poco favorables. No hay una secuencia fija de alertas ni un porcentaje de detección garantizado. La capacidad de respuesta procede de evaluar las reglas sobre nuevos datos sintéticos; no se afirma aprendizaje autónomo ni conexión con una entidad financiera.

## Cómo se evalúa

La unidad de evaluación es una **transferencia**, no una alerta ni una cuenta. Una transferencia queda señalada si aparece en la evidencia de al menos una alerta. Se cuenta una sola vez aunque intervenga en varias.

- **Verdadero positivo (TP):** transferencia señalada que pertenece a un patrón inyectado.
- **Falso positivo (FP):** transferencia ordinaria señalada.
- **Falso negativo (FN):** transferencia de un patrón inyectado que no queda señalada.
- **Verdadero negativo (TN):** transferencia ordinaria sin señalar.
- **Precisión:** `TP / (TP + FP)`.
- **Exhaustividad:** `TP / (TP + FN)`; proporción de transferencias etiquetadas recuperadas.

Las métricas usan el mismo prefijo temporal para todos los métodos. Se muestran como no disponibles cuando su denominador es cero. Señalar evidencia anterior al momento de una alerta es una atribución retrospectiva dentro del prefijo disponible; no equivale a haber detectado cada transferencia cuando ocurrió.

La ampliación contextual conserva la secuencia de demostración original, sin cambiar sus etiquetas para mejorar las cifras. Sus parámetros se registraron en [el protocolo previo](docs/contextual_preregistration.json) antes de implementar el método. El estado de ese archivo corresponde a ese momento histórico. Una batería independiente de 64 casos sintéticos incluye variantes, actividad ordinaria y pares observables idénticos con etiquetas opuestas. Sirve para contrastar mecanismos y exponer límites; no es una validación bancaria ni una muestra estadística de producción. Los resultados y las variantes que empeoran se conservan en el análisis regenerable.

## Reproducir

Requisitos: Node.js 22 o posterior y Python 3.11 o posterior. El desarrollo se verifica con Node.js 24 y Python 3.11. La única dependencia de compilación es `esbuild@0.28.2`, fijada en `package-lock.json`. La aplicación publicada no tiene dependencias de red ni necesita claves.

```sh
npm ci
npm run reproduce
npm run preview
```

Abre `http://127.0.0.1:5358`. `npm run reproduce` ejecuta las pruebas del motor y regenera los datos, el análisis, el HTML autocontenido y los paquetes de descarga. También puedes abrir `dist/index.html` directamente sin servidor.

Para preparar los activos del portafolio local:

```sh
python build.py --portfolio
```

Este comando copia únicamente los artefactos públicos a `../portafolio/assets/demos/anomalias-transaccionales`. No publica en Vercel.

La comprobación de navegador es independiente del build. Requiere Playwright para Python y Chrome; véase `tests/browser_qa.py --help`. Sus recibos y capturas se conservan en `outputs/qa-*` y no forman parte del conjunto de datos.

## Limitaciones y supuestos

La distribución de pagos y las relaciones se han construido para enseñar los mecanismos. Las etiquetas describen patrones inyectados, no delitos ni casos bancarios investigados. No se estima prevalencia real, riesgo individual, eficacia regulatoria ni ahorro comercial.

El detector no aprende de otros periodos. La comparación es descriptiva sobre secuencias sintéticas y sus sensibilidades, sin ajuste a datos de producción. Una ventana corta puede omitir una cadena lenta; una ventana amplia puede relacionar movimientos ordinarios. Exigir importes similares puede omitir una secuencia extraña cuyos importes varían mucho. Un comercio legítimo puede ser indistinguible de un patrón inyectado si solo observamos esas transferencias. Los falsos positivos son parte del resultado.

Los saldos se muestran sin comisiones, tipos de cambio, reversos, límites operativos o liquidación interbancaria. No se bloquea ninguna cuenta ni se ejecutan transferencias reales. Una alerta pide revisión; no determina una conducta ilícita.

## Referencias

- [IBM AMLSim](https://github.com/IBM/AMLSim): referencia conceptual sobre generación de transacciones sintéticas y patrones de red. Este proyecto utiliza un generador propio y no presenta sus datos como un conjunto de IBM.
- [Stripe Dashboard](https://docs.stripe.com/dashboard/basics): referencia de organización visual. La interfaz, el nombre y el código de Trama son propios; no existe integración con Stripe.
