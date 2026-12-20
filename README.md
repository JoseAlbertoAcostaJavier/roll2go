# roll2go
Roll2Go es un proyecto de TFG para la carrera de Ingeniería Informática en la UMA. 
# ¿Para que sirve Roll2Go?
Inspirado en diversas aplicaciones web como Nivel20, Pathbuilder o DnDBeyond, Roll2Go ha sido diseñado a modo de nexo entre usuarios y Directores de juego a la hora de crear campañas y personajes para diversos sistemas. A diferencia de otros navegadores web, Roll2Go incluye una opción gratuita para exportar los personajes directamente a modelo FoundryVTT, mediante un ID único asociado a cada personaje.

# Módulo de FoundryVTT

`foundry-module/` contiene Roll2Go Importer, el módulo que importa personajes en FoundryVTT 14 con dnd5e 6.1. `npm run build` lo construye solo; en desarrollo, ejecuta `npm run build:foundry`. Crea `foundry-module/dist` y el zip de `public/foundry`, que no se guardan en git.

Para instalarlo, pega `<dirección de Roll2Go>/foundry/module.json` en «Install Module» de FoundryVTT.

# Despliegue
Tras desplegar la ficha de personaje (hojas `sheet.version` 2), ejecuta una vez:

- `npm run import:5etools -- --data <carpeta data de 5etools>`: vuelve a importar el catálogo (corrige las competencias de armas del Pícaro y el Monje).
- `npm run migrate:levels`: convierte los personajes antiguos a la hoja v2. Los que no se pueden convertir (falta su clase o su trasfondo en el catálogo) se listan al final y se quedan como estaban.

Tras desplegar la subida de nivel:

- Vuelve a ejecutar `npm run import:5etools -- --data <carpeta data de 5etools>` (rasgos enlazados de clase y subclase, estilos de combate por clase, maestrías solo con armas base) y **reinicia el servidor** después: el catálogo se guarda en caché hasta 1 h.
- Los personajes que ya tomaron un nivel con rasgos que antes no se importaban (p. ej. el nivel 3 de subclase: Student of War, Hunter's Prey…) no reciben esas elecciones solos: hay que borrar ese nivel y volver a subirlo.

Tras desplegar los conjuros:

- Vuelve a ejecutar `npm run import:5etools -- --data <carpeta data de 5etools>` y **reinicia el servidor**: los conjuros ganan clases, etiquetas, mejora y nombre en español, y las clases su modo de lanzamiento. Hasta reimportar, el catálogo descarta las clases y los conjuros guardados con el formato anterior. La reimportación también trae las tierras del Círculo de la Tierra (se eligen en la ficha), los conjuros de las invocaciones y los conjuros a elegir de las dotes (Iniciado en la magia…).
- Los personajes creados antes con una dote de conjuros elegidos (p. ej. el Acólito) no los tienen guardados: hay que rehacer su creación (si son de nivel 1) o anotarlos. Los Clérigos Taumaturgos y Druidas Magos eligen el truco que les falta en su siguiente subida.

Tras desplegar la ampliación de conjuros:

- Vuelve a ejecutar `npm run import:5etools -- --data <carpeta data de 5etools>` (listas de la dote base de Iniciado en la magia y conjuros del Pacto del tomo) y **reinicia el servidor**.
- Los personajes ya creados de nivel alto reciben en su siguiente subida los rasgos nuevos que les falten (Arcano místico, Descubrimientos mágicos, conjuros gratis del Sabio de la escuela). Un Mago 20 sin Conjuros distintivos debe borrar el nivel 20 y volver a subirlo.

Tras desplegar las defensas (resistencias, inmunidades y vulnerabilidades):

- Vuelve a ejecutar `npm run import:5etools -- --data <carpeta data de 5etools>` y **reinicia el servidor**: hasta reimportar los libros, el catálogo no trae las defensas de especies, linajes, dotes y objetos.

Tras desplegar el alcance de los ataques:

- Vuelve a ejecutar `npm run import:5etools -- --data <carpeta data de 5etools>` y **reinicia el servidor**: hasta reimportar los libros, las armas a distancia y arrojadizas no muestran su alcance.

Tras desplegar las Acciones:

- Vuelve a ejecutar `npm run import:5etools -- --data <carpeta data de 5etools>` y **reinicia el servidor** tras borrar la caché de datos de Next (`.next/cache` en producción, `.next/dev/cache` en desarrollo; si no, los datos de antes de reimportar se ven hasta 1 hora): hasta reimportar, la pestaña Acciones no muestra los rasgos de clase y subclase que se usan como acción, acción adicional o reacción, ni las acciones básicas (Atacar, Esquivar…). `npx tsx scripts/report-activation.ts --data <carpeta data de 5etools>` lista la activación de cada rasgo para revisarla.

Tras desplegar los usos y acciones:

- Vuelve a ejecutar `npm run import:5etools -- --data <carpeta data de 5etools>` y reinicia el servidor tras borrar la caché de datos de Next (`.next/cache` en producción, `.next/dev/cache` en desarrollo).

Tras desplegar el inventario:

- Vuelve a ejecutar `npm run import:5etools -- --data <carpeta data de 5etools>` para tener la capacidad de mochilas, bolsas y cofres, y **reinicia el servidor** tras borrar la caché de datos de Next (`.next/cache` en producción, `.next/dev/cache` en desarrollo; si no, los contenedores no aparecen hasta 1 hora después).

Tras desplegar la elección de objetos e idiomas:

- Vuelve a ejecutar `npm run import:5etools -- --data <carpeta data de 5etools>` y reinicia el servidor tras borrar la caché de datos de Next.

Tras desplegar los rasgos compactos:

- Vuelve a ejecutar `npm run import:5etools -- --data <carpeta data de 5etools>` y reinicia el servidor tras borrar la caché de datos de Next.
