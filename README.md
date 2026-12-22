# MedTech Logs App · v4.18 beta

Las tarjetas de error y aviso incluyen pautas de intervención de la ficha técnica local y secciones de procedimiento asociadas al código en el manual indexado, con página, tabla y texto original. Las traducciones disponibles son locales; las instrucciones sin evidencia documental no se inventan. La intervención requiere autorización y comprobación del procedimiento completo.

Cada código del informe muestra una tarjeta con un color y una etiqueta de gravedad: error (rojo), aviso (amarillo), información (verde) o sin clasificar (gris). Las referencias duplicadas de una misma tabla se agrupan; las clasificaciones automáticas se señalan como orientativas y no sustituyen la documentación validada.

La captura fotográfica ahora localiza la tabla y lee cada celda de código por separado. Los identificadores de casco y los números de serie de la descripción no se convierten en códigos. Conserva el texto OCR completo como alternativa; cuando una fila no se puede leer con suficiente evidencia, muestra el recorte y las opciones para que el técnico confirme el código antes de analizarlo. No se envían fotografías ni manuales a un servicio de OCR: Tesseract.js se ejecuta en el navegador (la descarga inicial de dependencias requiere Internet). No es un diagnóstico clínico ni certifica una reparación.

Pruebas: `node --check app.js && node --check ocr-layout.js && node test.cjs && node --test tests/core-ocr.test.cjs`. Los casos de regresión son sintéticos y no contienen fotografías, manuales ni identificadores reales.

# MedTech Logs Local v3.6

Aplicación web de análisis documental. La distribución pública no incluye fichas de fabricante. La demostración es ficticia y se ejecuta por separado.

## Uso

1. Abre la aplicación por HTTPS o en localhost. Selecciona «Ver ejemplo ficticio» para probar el informe.
2. En Equipos crea un modelo y añade fichas autorizadas. Para importar una biblioteca local usa Ajustes → Fichas privadas → Importar fichas sin reemplazar datos. Al importar, se ignoran mayúsculas y los prefijos Model o Modelo antes de un número. Se prioriza el equipo activo compatible y se pide confirmación. Las fichas existentes tienen prioridad.
3. Comprueba el equipo seleccionado antes de analizar texto, archivos o fotografías. Verifica los códigos reconocidos y la documentación original. Los códigos sin ficha quedan sin validar.
4. Exporta periódicamente la copia completa desde Ajustes. Restaurar esa copia reemplaza la biblioteca y el historial. La importación de fichas es independiente.

## Ejemplo de biblioteca local

```json
{"format":"medtech-rules-1","maker":"Ejemplo","model":"Simulador","rules":{"TEST01":{"title":"Aviso ficticio","severity":"warning","cause":"Simulación","steps":["Revisar el ejemplo"],"source":"Prueba sintética"}}}
```

## Privacidad y límites

Los archivos locales y los informes se almacenan en IndexedDB de este navegador, sin cifrado propio. Las copias incluyen información local. No publiques registros, manuales ni fichas privadas. El borrado de datos del navegador puede eliminar la biblioteca. Las actualizaciones no borran informes anteriores.

El núcleo utiliza reglas y búsqueda literal. OCR y PDF descargan dependencias externas y pueden requerir Internet. Se admiten LOG, TXT, CSV, ZIP y GZ según soporte del navegador. La lectura automática puede contener errores. Las coincidencias no confirman causas ni aptitud clínica.

Para actualizar una instalación anterior, abre la aplicación con conexión y vuelve a cargarla hasta ver v3.6. No borres los datos locales. Los cambios de esta versión no eliminan versiones antiguas del historial Git.

## Revisión de registros

El cuadro de análisis permite corregir el OCR o pegar texto. Se analiza junto con los archivos. Las etiquetas de código y las columnas TYPE, TIPO o CODE de tablas sencillas ayudan a localizar identificadores. Los candidatos alfanuméricos pueden ser referencias ajenas a una avería. Verifica los originales. Se incluyen hasta tres extractos por código, 40 avisos sin código y, si no hay candidatos, hasta ocho líneas iniciales. Los informes pueden incluir texto sensible. Usa solo registros autorizados y anonimizados.

## Fotografías y biblioteca local

Analizar muestra las fichas y los manuales del modelo seleccionado. Importa primero las fichas y añade el PDF al mismo modelo en ese navegador. El PDF aporta extractos y no crea fichas. El OCR intenta una segunda lectura como bloque de texto. Compara las dos lecturas antes de analizar. Solo se procesa el texto principal junto con los archivos seleccionados. Las posibles confusiones de caracteres se sugieren para revisión sin asignar una avería.

En v3.6 la cámara busca el encabezado TYPE o TIPO, intenta leer la columna y compara las coincidencias con la lectura completa. Muestra automáticamente un informe provisional del texto acumulado. Los archivos adjuntos se incorporan al pulsar Analizar registros. Verifica los códigos, las filas omitidas y los extractos locales. Una coincidencia documental no valida el diagnóstico.

Con el PDF local, las coincidencias sin ficha muestran la referencia encontrada. En tablas compatibles se distinguen avisos de temperatura y paradas mediante frases explícitas. Son interpretaciones provisionales. Las fichas locales tienen prioridad. Los informes antiguos conservan su resultado original.

Si la columna contiene un código sin referencia con dígitos confundibles, se prueban dos contrastes adicionales. En esa comparación se corrige si ambas lecturas coinciden, mantienen el número de filas y existe una referencia local. Comprueba los cambios en la fotografía. Para códigos aislados sin resolver se ofrecen alternativas por línea que requieren confirmación.

La lectura de la columna también se contrasta con la descripción de la misma fila. Si un código carece de referencia, se comprueba si una alternativa de un dígito tiene un título inequívoco en la tabla del PDF y coincide con las palabras que aparecen a su derecha. Comprueba los cambios indicados junto a la foto. Usa Repetir OCR para sustituir el texto anterior.

Los extractos de tablas numeradas se delimitan en cada página. Los resúmenes locales en español se basan en frases reconocidas y pueden ser parciales. El botón de traducción inglés-español utiliza la API Translator del navegador cuando está disponible. Puede ser necesario descargar el modelo. Comprueba el PDF original, especialmente las cifras, las negaciones y las instrucciones técnicas.

En tablas con horas legibles a la izquierda de TYPE se vuelve a leer cada celda por separado. La descripción de conexión se conserva como evidencia de la pantalla, sin copiar el identificador ni el tipo del accesorio al código. Cuando faltan las referencias de posición se conserva la lectura de columna o de pantalla.

## Consulta complementaria con IA (v4.11)

En los códigos sin clasificar o los fallos/avisos sin pautas documentadas aparece una sección para revisar una pregunta, copiarla y abrir ChatGPT en una pestaña independiente. Pega y envía la consulta para que ChatGPT busque fuentes de Internet. No requiere clave de API, no ejecuta consultas automáticas y no importa ni valida respuestas. Se incluyen fabricante/modelo, código y una descripción genérica reconocida, nunca los logs completos, datos de pacientes, número de serie, fotografías o manuales. Revisa el texto antes de compartir. Contrasta siempre las fuentes con el procedimiento del fabricante. A1 con el texto explícito de recepción de código de Linux sigue sin gravedad confirmada, pero explica ese significado.

## Traducción en móvil (v4.11)

Los botones para traducir pautas y extractos están disponibles incluso en navegadores sin Translator. Si todas las frases se reconocen se muestra una traducción local; si el navegador permite IA local se intenta traducir el original completo. Si no está disponible o falla, se ofrece copiar una consulta de traducción, abrir ChatGPT y pegar manualmente su respuesta para verla en la tarjeta durante el análisis. No se envía ningún texto automáticamente: comparte solo extractos autorizados y comprueba la traducción con el original.

## Traducción automática de pautas (v4.11)

Las frases reconocidas se traducen inmediatamente. El resto de pautas del manual se traduce, tras activar el motor local una vez, al desplegar el código. Utiliza el traductor integrado del navegador si está listo o Transformers.js con OPUS-MT inglés-español, en un Web Worker separado. Se descargan archivos públicos del modelo (aprox. 130–150 MB); no se envían manuales ni pautas a un servidor de inferencia. Las traducciones son orientativas: comprueba las condiciones, negaciones, cifras y el original. Si un control conservador detecta diferencias numéricas o ausencia de una negación/condición, conserva la pauta original. Se puede cancelar y desactivar en Ajustes. Si el dispositivo no soporta el motor, se mantiene la alternativa manual.

## Pantalla de análisis simplificada (v4.12)

La pantalla Analizar conserva el selector de equipo y las funciones de fotografía/importación/análisis. La gestión de equipos y manuales sigue en Equipos, y la importación de bibliotecas de fichas en Ajustes. Se ha retirado el panel duplicado y el campo opcional de serie de los nuevos análisis; no se borran los informes existentes.

## Texto de registro plegable (v4.13)

En Analizar, abre «Texto del registro o de la fotografía» para ver, pegar o corregir el texto. El apartado permanece cerrado por defecto, tanto en el móvil como en el ordenador; el análisis sigue utilizando su contenido aunque esté plegado.

## Confirmación compacta de fotografía (v4.14)

La última fotografía seleccionada se indica con «Fichero añadido» y su nombre. Se elimina la miniatura general en ordenador y móvil, sin modificar la lectura OCR, los recortes de confirmación ni la posibilidad de repetir el OCR o limpiar las capturas.

## Eliminar manuales (v4.15)

En Equipos, cada manual indexado tiene un botón Eliminar. La confirmación identifica el equipo y la posición del manual, incluso si hay dos con el mismo nombre. Borra solo la copia e índice de ese documento en el navegador; no elimina el archivo original del dispositivo, otros manuales ni informes guardados. Los siguientes análisis consultan los manuales restantes.

## Detección multimarca sin manual (v4.16)

La lectura de códigos no requiere fichas ni manuales. En tablas con una columna CODE/TYPE explícita, se amplía el recorte de códigos largos respetando las columnas de fecha y descripción. En columnas mixtas, los posibles errores I/1 u O/0 al inicio de un código numérico se proponen para confirmación, no se corrigen automáticamente. Los prefijos explícitos Error:, Fault:, Warning: e Information: permiten clasificar orientativamente un evento; las causas y pautas específicas siguen requiriendo documentación verificable.

## Descripciones de logs en español (v4.17)

La tarjeta muestra la descripción real del registro, no una causa genérica, aunque no exista manual. Las frases completas reconocidas se traducen inmediatamente; el resto se traduce con el mismo motor local opcional que las pautas. Al activarlo, el análisis posterior traduce automáticamente las descripciones. Se conservan el código, gravedad, mensaje original y todas las advertencias. El texto se procesa dentro del dispositivo, sin enviar los logs a una API.

## Tablas compactas (v4.18)

Cuando fecha y hora comparten la misma línea, se delimitan las celdas y las descripciones mediante los puntos medios entre filas contiguas. Evita mezclar códigos o perder descripciones en tablas con poco espacio vertical. Los formatos con fecha y hora en líneas distintas conservan su tratamiento anterior.
