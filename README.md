# MedTech Logs — distribución GitHub Pages

Esta distribución tiene un catálogo vacío para evitar publicar fichas privadas. Importa la biblioteca JSON privada desde Ajustes > restaurar copia, antes de añadir otros datos (la restauración reemplaza la biblioteca e historial). El ejemplo usa fechas ficticias. Nunca subas el JSON privado, manuales ni logs a GitHub.

Publicación: crea MedTech-Logs-App, sube todos los archivos del ZIP descomprimido a la raíz, activa Settings > Pages > Deploy from a branch > main > / (root).

# MedTech Logs Local v0.2

PWA estática, sin Python, Docker, Raspberry Pi ni servidor de procesamiento. Los datos se guardan en IndexedDB del navegador. La web HTTPS sirve únicamente para distribuir los archivos de la app. No subas manuales, logs o copias privadas al alojamiento.

## Instalación desde Windows sin Mac
1. Descomprime el ZIP. Crea un repositorio nuevo en GitHub (por ejemplo medtech-logs-local). Para GitHub Pages gratuito normalmente será público: sube solamente los archivos de esta distribución, nunca documentación privada. Comprueba que tienes autorización para publicar las fichas técnicas incluidas; si no, utiliza alojamiento estático privado con HTTPS o elimina el catálogo antes de publicar.
2. Sube el contenido de la carpeta, con index.html en la raíz. En Settings > Pages, configura Deploy from a branch, main, / (root). Abre la URL HTTPS que GitHub indica. También sirve otro alojamiento estático HTTPS.
3. En iPhone, abre esa URL en Safari > Compartir > Añadir a pantalla de inicio. Abre el icono. En Android usa el menú del navegador > Instalar o Añadir a pantalla de inicio.
4. En Ajustes solicita almacenamiento persistente y exporta copias periódicas. No borres datos del sitio. El almacenamiento del navegador puede perderse; distintos navegadores, dispositivos u orígenes no comparten datos.
5. En Equipos selecciona BrainsWay y añade el PDF original. En Analizar importa el ZIP o carga el ejemplo. Para QMD u otros equipos crea/selecciona el modelo, incorpora manuales y muestras, y registra fichas verificadas. No se generan automáticamente procedimientos de reparación a partir de texto.

## Funciones y límites
- Núcleo offline después de primera carga y activación del service worker. ZIP incluido localmente; GZ requiere DecompressionStream compatible. Archivos hasta 64 MB; archivos grandes pueden consumir memoria. Solo se leen entradas LOG/TXT/CSV y sus GZ dentro de ZIP.
- OCR Tesseract.js y PDF.js descargados desde CDN al utilizarlos. Procesan localmente, pero requieren acceso a Internet para cargar dependencias y no se garantiza que funcionen offline. No se han podido probar estas dependencias en este entorno. Si falla OCR, pega texto reconocido con Texto en Vivo del iPhone. Si falla PDF, importa texto extraído en TXT. HEIC y PDF escaneado no garantizados.
- Traducción parcial por glosario ampliable, no traducción universal. Conserva el original. No hay IA generativa ni RAG semántico en esta entrega. Búsqueda literal de códigos o frases en páginas indexadas.
- Los informes y muestras conservan resultados y extractos, no todos los logs originales. Los PDF sí se conservan completos. Exportación JSON de la biblioteca e historial; impresión PDF depende del navegador. Las listas de comprobación no guardan marcas individuales.
- 11 fichas iniciales disponibles únicamente en la biblioteca privada separada, no catálogo exhaustivo ni validación clínica. Los códigos sin ficha y mensajes ambiguos se muestran como pendientes de revisión. No indica aptitud clínica ni confirma causa raíz. Los logs históricos no prueban estado actual. No usar para autorizar la vuelta a servicio sin comprobaciones del fabricante.
- Interfaz responsive; pendiente prueba física iPhone/Android. No se han publicado archivos ni instalado la app en tu teléfono. El alojamiento estático no procesa datos, pero sus administradores pueden modificar el código: usa un origen de confianza. No hay cifrado propio de los datos o copias JSON; protege el teléfono y las copias.

## Pruebas ejecutadas
Node.js: comprobación sintáctica de app.js, core.js, sw.js. Motor probado con siete registros del ZIP BrainsWay original, 216132 líneas no vacías, 12 códigos candidatos, 7 códigos con ficha; prueba de texto de la foto (tres códigos) y texto indeterminado. Descompresión ZIP con JSZip y GZ con zlib de Node en el ensayo; la ruta GZ del navegador aún requiere prueba. No prueba end-to-end del navegador. No se incluyeron archivos privados originales.
