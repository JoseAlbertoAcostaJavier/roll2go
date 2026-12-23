# Exportar a FoundryVTT como Plutonium: 5etools, automatización y animaciones — Diseño

Continúa `2026-12-20-exportar-foundry-design.md` (etapas 1 a 4, hechas). Lo que aquí no se dice sigue como allí.

## 1. Qué se quiere y por qué

El usuario quiere que importar una ficha dé lo mismo que importar cada cosa desde 5etools con Plutonium, sin tener que
instalarlo: si la ficha tiene «Espada larga», que se sabe que es `Longsword` del Manual de 2024 porque salió de 5etools, en
FoundryVTT aparece esa entrada, con su automatización y su animación.

### Objetivos

1. Cada cosa de la ficha se identifica por su entrada de 5etools: nombre en inglés, libro y tipo.
2. Se aprovechan **todos** los datos que 5etools prepara para FoundryVTT, no solo una parte.
3. Los rasgos de especie son objetos separados, como en Plutonium.
4. Con los módulos de automatización activos, lo que tenga automatización llega automatizado, sin pasos a mano.
5. Las animaciones funcionan aunque la ficha esté en español.
6. Todo lo anterior sobrevive a reimportar y a «Actualizar Roll2Go».

### Fuera de esta versión

- Importar monstruos, aventuras o cosas sueltas que no estén en una ficha.
- Escribir automatizaciones propias para lo que nadie cubre.
- Cargar libros nuevos en Roll2Go. Se puede con `import:5etools`, pero es otra tarea.

### Lo que sería un fracaso, aunque funcione

- Que sin esos módulos la importación empeore respecto a hoy.
- Que un personaje automatizado se duplique al reimportar, o pierda usos gastados.
- Que un rasgo de un libro propio reciba la automatización de uno oficial que se llama igual.
- Decir «automatizado» de algo que no lo está.

## 2. Datos comprobados (23 de diciembre de 2026)

**Plutonium 2.20.7** parte de la entrada de 5etools, toma las mecánicas del compendio de dnd5e si la entrada es del SRD, y
encima pone el texto de 5etools y los datos `foundry-*.json`. El módulo de automatización tiene prioridad sobre todo lo demás,
propiedad por propiedad. En objetos y especies pone la imagen de 5etools, enlazada desde su web; para conjuros y dotes tiene una tabla de
iconos por nombre.

**`plutonium-addon-automation` 0.9.2** (MIT) tiene 36 entradas propias, 2 de ellas del Manual de 2024. El resto lo pide a
Chris's Premades (CPR) a través de CAT.

**CAT 0.1.11** (Coven's Automation Toolkit) es donde se registran las automatizaciones: CPR y Gambit's Premades lo hacen. Busca
por `system.identifier`, tipo y reglas (2014 o 2024). `cat.utils.automationUtils.updateItem(objeto)` sustituye el objeto por el
automatizado y conserva solo una lista fija: nombre, descripción, cantidad, equipado, contenedor, avances, preparado y pocas más.
**No conserva** las marcas de otros módulos (salvo DDB Importer y Tidy5e), la sintonización, los usos gastados fuera de los conjuros, la
característica de lanzamiento, los requisitos ni la carpeta. Si falla no lanza ningún error.

**Datos de 5etools para FoundryVTT, Manual de 2024**

| Tipo | Entradas | Con datos | ¿Los usa hoy Roll2Go? |
| --- | --- | --- | --- |
| Rasgos de clase | 283 | 124 | Sí |
| Rasgos de subclase | 309 | 183 | Sí |
| Dotes | 77 | 41 | Sí |
| Conjuros | 391 | 46 | Sí |
| Objetos | 217 | 24 | Sí |
| **Maniobras, invocaciones, metamagia…** | 58 | **51** | **No** |
| **Rasgos de especie** | 38 | **11** | **No** |

**Lo que CAT reconoce**, comprobado en FoundryVTT con los 48 personajes de prueba: 851 de 2088 objetos. Por tipos: 226 de 431 rasgos y
opciones de clase, 139 de 243 conjuros y 24 de 77 dotes. Ningún arma. Detalle en `docs/audits/2026-12-foundry-plutonium.md`.

**Animaciones:** Automated Animations busca por nombre en una tabla. La de D&D5e Animations tiene 2578 nombres en inglés
(Longsword, Fireball, Rage…). Al atacar prueba primero el nombre de la actividad y después el del objeto; si el objeto lleva una
animación propia en sus marcas, usa esa.

**Idioma:** las 2292 entradas de los personajes de prueba llevan ya su identificador en inglés. CAT y CPR no buscan por nombre;
Gambit's lo hace en unos pocos casos («Booming Blade», «Subtle Spell»).

**Licencias:** el manifiesto de Plutonium dice `UNLICENSED`, así que no se copia su código. El de `plutonium-addon-automation` es
MIT y se puede reutilizar citándolo. CAT se usa por su API, sin copiarlo.

## 3. Enfoques considerados

| Enfoque | A favor | En contra |
| --- | --- | --- |
| **A. Roll2Go envía los datos y se automatiza con CAT** (elegido) | Sirve para libros propios; sin copias que mantener; no exige Plutonium | Solo llega lo cargado en Roll2Go; hay que cuidar lo que CAT borra |
| B. El módulo lleva 5etools dentro, como Plutonium | Tiene todos los libros | Dos copias de los datos; pesa mucho; los libros propios quedan fuera |
| C. Pedir a Plutonium que importe cada cosa | Resultado idéntico | Obliga a instalarlo; se pierden los cambios de Roll2Go y las etapas 3 y 4 |

## 4. Cómo se usa

**Al importar** no cambia nada: enlace, casillas y botón. En «Opciones» aparece una más:

| Opción | Por defecto | Cuándo se ve |
| --- | --- | --- |
| Automatizar rasgos, conjuros y objetos | Sí | CAT activo y con alguna fuente |

Si falta el módulo, la opción sale desactivada y dice cuál hace falta, para que se sepa que existe. Las animaciones no tienen opción (§7): la
pestaña «Ayuda» dice qué módulos hacen falta.

**El informe** distingue cuatro estados: *Automatizado* (y por quién: «CPR», «Gambit's»), *Completo*, *A mano* e *Incluido*. Un
rasgo que estaba «a mano» y se automatiza pasa a *Automatizado*.

**En la ficha** se ve lo mismo que hoy: nombres y textos en español si así se eligió.

## 5. De 5etools a FoundryVTT

### 5.1. Identidad

Cada objeto importado guarda en sus marcas `source5e: { name, source, kind }`: el nombre en inglés y el libro («Longsword»,
«XPHB»). Se saca de lo que ya se exporta (`name`, `key` y la clave del libro). Con eso se buscan automatización y animación. Los
objetos personalizados y los de libros propios no la llevan.

Cada objeto lleva también su libro y sus reglas de verdad (`system.source`): 2014 para los libros de entonces. Hoy se escribe siempre 2024, y
CAT no reconoce lo que es de Tasha o de Xanathar.

### 5.2. Orden de las capas

1. Entrada de Roll2Go: nombre, texto y datos.
2. Mecánicas del compendio de dnd5e, si está. Es lo que hace Plutonium y lo que ya se hace.
3. Si no está, los datos `foundry` de 5etools.
4. Automatización de CAT, si se pide y existe.

En 267 entradas del Manual de 2024, 5etools marca `ignoreSrdActivities` o `ignoreSrdEffects`: ahí **mandan sus acciones o sus
efectos sobre los del compendio**. Hoy no se respeta y se corrige. Si esos datos no se pueden convertir, se dejan los del
compendio: es mejor eso que un rasgo sin acciones.

Una acción que no se entiende no se inventa: Booming Blade sale hoy como un ataque de conjuro a distancia, que no lo es. Se deja sin ataque
y «a mano».

### 5.3. Lo que falta por cargar

- `matchFoundry` empareja también `foundry-optionalfeatures.json` con las opciones, y `raceFeature` con los rasgos de especie.
- Los datos nuevos se llevan a la base de datos con el script, que solo actualiza esos campos: ni crea, ni borra, ni toca textos.
- Las opciones elegidas (maniobras, invocaciones…) usan la misma conversión que los rasgos, con sus acciones y su coste.

### 5.4. Rasgos de especie

Al importar de 5etools se guardan, además del texto completo, los rasgos por separado: nombre, texto, nivel si lo tiene y datos de
FoundryVTT. La exportación los envía y el módulo crea un objeto por rasgo.

- **Si la especie está en el compendio,** los rasgos salen de él, como hoy.
- **Si no,** uno por rasgo desde Roll2Go. Los que solo describen tamaño, velocidad o tipo de criatura no crean objeto: ya están en la
  especie. Los usos de Roll2Go van al rasgo que los tiene.
- **Al reimportar una ficha anterior,** la especie se conserva y los rasgos se añaden. El contador suelto que se creó en su lugar
  se quita y sus usos gastados pasan al rasgo.
- El texto de un rasgo traducido se separa por los mismos títulos. Si no coinciden, ese rasgo va en inglés y se avisa.

### 5.5. Iconos

Para lo que no está en el compendio, un icono según qué es: escuela del conjuro, tipo de arma o armadura, clase o especie. Se toman
de los que trae FoundryVTT; no se copian los de otros módulos.

## 6. Automatización

Ocurre **después** de una importación correcta, como un paso aparte: si falla, el personaje ya está bien.

1. **Candidatos:** lo importado de libros oficiales que siga sin automatizar, también lo de importaciones anteriores: si no, una ficha
   importada antes de instalar CAT no se automatizaría nunca. Quedan fuera lo editado a mano, lo creado
   en FoundryVTT, lo personalizado y los libros propios, porque CAT busca por identificador y un «Monk» de la comunidad recibiría
   los rasgos del oficial. Tampoco se repite lo que el jugador haya quitado en CAT.
2. **Preguntar a CAT** qué fuente preferida tiene cada uno. Se respeta el orden de fuentes de sus ajustes. Se descarta la que es de otra
   clase o subclase (`config.subclassIdentifier`, `scales[].classIdentifier`): «Psionic Power» lo tienen el Guerrero psiónico y el Puñal
   del alma, y CAT solo conoce el segundo. Se compara con la clase **del rasgo**, que Roll2Go apunta en su marca (`owners`), no con las del
   personaje: puede tener las dos. También se descarta la homónima de otra clase o especie (`sourceType`: «Awakened Mind» es del Gran
   Primigenio y de un elfo) y, como CAT vuelve a buscarla por su cuenta, se le presta en memoria el origen del rasgo. Los identificadores que CPR escribe de otra forma se ponen ya al convertir, para que clases, escalas y
   fórmulas coincidan:
   `combat-superiority` es `superiority-dice`, sin el que las maniobras no gastan dados, y la subclase del zelote es `path-zealot`.
3. **Guardar una copia** del objeto y aplicar, de uno en uno.
4. **Devolver lo que CAT quita:** marcas de Roll2Go y de otros módulos, sintonización, usos gastados (sin pasar del nuevo máximo),
   característica de lanzamiento, requisitos, tipo de rasgo, texto, carpeta e icono si el jugador lo cambió.
5. **Comprobar:** el objeto sigue existiendo, con el mismo id, tipo y marca, y lleva la marca de CAT, que no avisa cuando no hace nada. Si no, se restaura la copia y se dice en el informe.
6. **Recalcular la huella** de lo guardado. Sin esto, la siguiente importación creería que el jugador lo ha editado. También la de las clases
   y subclases, porque CAT les añade las escalas que necesitan sus rasgos.

**Corte a mitad:** antes de empezar se apuntan en el personaje (`automating`) las marcas de lo que se va a tocar. Si se cierra la página, la
siguiente importación las repone y no duplica nada.

**Si otro módulo sustituye el objeto** (actualizar a mano su automatización desde CAT), el módulo le devuelve la marca de Roll2Go antes de
que se guarde y recalcula su huella, para que no cuente como editado. Lo que el jugador configure en CAT se conserva siempre.

**Al reimportar:** lo que no cambió en Roll2Go no se toca y sigue automatizado. Lo que cambió se sustituye, sin las marcas de la
automatización anterior, y se vuelve a automatizar. Si se sustituye una clase, vuelven las escalas de CAT aunque la opción esté quitada.
Si se desactiva la opción, lo ya automatizado se queda como está; quitarlo es cosa de CAT.

**«Actualizar Roll2Go»** no cambia: los usos se leen del objeto y su contador se reconoce por la marca.

**Quién puede:** quien es dueño del personaje y tiene permiso en CAT, que de fábrica solo lo da al director de juego. A un jugador se le
avisa y el resto se importa.

Una versión de CAT sin esta función, o con otra forma, cuenta como «no disponible»: se avisa una vez y no se automatiza.

## 7. Animaciones

Hay que dar a Automated Animations el nombre en inglés sin cambiar el que se ve. Antes de lanzar cada animación, ese módulo avisa a los demás
(`AutomatedAnimations-WorkflowStart`) y deja cambiar el objeto y volver a buscar (`recheckAnimation`). Roll2Go responde con un sustituto del objeto que
solo cambia el nombre, sacado de su marca (`source5e`). **No se escribe nada en la ficha.**

La primera versión de este diseño copiaba la animación en cada objeto. Se descartó: ocupaba unos 4 KB, no se enteraba si cambiaba la tabla,
había que reimportar y no cubría los efectos. A cambio, el módulo tiene que estar activo al jugar, no solo al importar.

- **Efectos:** se busca el objeto del que salen, aunque estén en otro personaje. Los de concentración se llaman en la tabla «Concentrating: …».
- **Manda el jugador:** una animación puesta a mano, o un nombre visible que contenga con palabras enteras uno de la
  tabla (también las entradas que añada la mesa: «Espada larga» en «Espada larga +1»), no se tocan.
- **CAT:** en «On & Override» frena él la otra animación. En «On & Defer» solo cede si reconoce el nombre que se ve, así que a lo automatizado no se
  le cambia: se lanzarían las dos. Tampoco a los efectos de lo automatizado en ninguno de esos dos ajustes: CAT solo frena la del objeto.
- **Libros propios:** sin marca de 5etools, se buscan por el nombre que se ve.

## 8. Dónde va el código

```text
lib/rules/import/{foundry,normalize}.ts        emparejar opciones y rasgos de especie; separarlos
lib/rules/dnd2024/export/, lib/shared/foundryExport.ts   rasgos de especie en lo exportado (campo opcional)
foundry-module/src/convert/entries.ts          rasgos de especie, prioridad de los datos de 5etools
foundry-module/src/convert/icons.ts            icono según qué es
foundry-module/src/automate/{plan,cat}.ts      qué se automatiza (puro) y hablar con CAT
foundry-module/src/automate/animations.ts      nombre en inglés para las animaciones, al jugar
```

- Todo lo que conoce CAT o Automated Animations vive en `automate/`: si cambian, se toca un sitio.
- Los campos nuevos de lo exportado son opcionales: un módulo anterior los ignora y el nuevo entiende los archivos viejos.
- El módulo sigue sin depender de ninguno; los declara como recomendados en su manifiesto.

## 9. Etapas

1. **Comparar con Plutonium. Hecha.** Importar la misma lista con los dos en «Roll2Go Pruebas» y apuntar las diferencias. Probar allí CAT y
   las animaciones con unos pocos objetos. Confirma o corrige las cifras del §2 antes de construir encima.
2. **Todos los datos de 5etools. Hecha.** Opciones, rasgos de especie, prioridad y iconos.
3. **Automatización. Hecha.** Con CAT, sobre lo importado de libros oficiales.
4. **Animaciones. Hecha.** Con el nombre en inglés, al lanzarlas.

Cada etapa se entrega funcionando y con su revisión.

## 10. Pruebas

**Automáticas:** emparejado de opciones y rasgos; separación de los 38 rasgos de especie del Manual sin perder texto; qué se
automatiza y qué no; lo que se devuelve tras un CAT falso que borra lo que borra el de verdad; huellas después de automatizar.

**Lista de comparación (unas 30 cosas):** armas, armaduras y objetos mágicos; conjuros de ataque, salvación, área e invocación;
rasgos y subclases del SRD y de fuera; maniobras e invocaciones; dotes; y tres especies.

**Se acepta cuando:**

1. Sin CAT ni animaciones, los 48 personajes de prueba dan un resultado igual o mejor que hoy, con 0 objetos no válidos.
2. Las maniobras, invocaciones y metamagias con datos en 5etools llegan con sus acciones y su coste.
3. Una especie que no está en el compendio crea un objeto por rasgo, sin perder texto ni usos.
4. Para la lista de comparación, cada diferencia con Plutonium está corregida o explicada.
5. Con CAT, un guerrero Maestro de batalla y un mago llegan automatizados, y una maniobra y un conjuro funcionan en combate.
6. Reimportar el mismo personaje automatizado no cambia ni duplica nada, y al subir de nivel conserva usos y sintonización.
7. «Actualizar Roll2Go» devuelve los usos de un rasgo automatizado.
8. Un libro propio con un rasgo llamado como uno oficial no se automatiza.
9. Un fallo provocado en CAT deja el objeto como estaba y sale en el informe.
10. «Espada larga» y «Bola de fuego» se animan con la ficha en español.

## 11. Riesgos

- **CAT está en su versión 0.1** y puede cambiar. Va aislado, se comprueba antes de usarlo y todo funciona sin él.
- **Midi-QoL cambia cómo se juega** (tiradas y daño automáticos). Es una decisión de cada mesa: Roll2Go no activa módulos ni ajustes.
- **Reimportar los libros** en la base de datos toca el catálogo de todos los personajes. Se hace primero sin guardar (`--dry-run`) y con
  permiso del usuario.
- **La carpeta de datos de 5etools** que usaban el script y una prueba ya no está. La copia que trae Plutonium tiene los mismos archivos.
- **Las pruebas necesitan más módulos** en «Roll2Go Pruebas». Nunca en «Renacidos».

## 12. A decisión de quien construya

Nombres internos, textos exactos y qué icono va con cada cosa, siempre que se cumplan las pruebas del §10.
