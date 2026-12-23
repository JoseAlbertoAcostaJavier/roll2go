# Roll2Go y Plutonium en FoundryVTT: comparación y pruebas

23 de diciembre de 2026, en el mundo «Roll2Go Pruebas». Etapa 1 de `2026-12-23-foundry-como-plutonium-design.md`.

FoundryVTT 14.371, dnd5e 6.1.2, Plutonium 2.20.6, `plutonium-addon-automation` 0.9.2, CAT 0.1.11, CPR 2.1.11, Gambit's Premades
3.0.8, Midi-QoL 14.7.1, DAE 14.6.10, Automated Animations 8.0.7, D&D5e Animations 3.3.0, Sequencer 4.3.1, JB2A de Patreon 0.9.4.

## 1. Resumen

- **De 31 cosas comparadas, 24 llegan igual o mejor** que con Plutonium, 2 tienen una diferencia menor y 5 faltan o están mal.
- **CAT reconoce lo que importa Roll2Go aunque esté en español:** 851 de 2088 objetos (41 %) de los 48 personajes de prueba.
- **Funciona en combate:** una maniobra automatizada sumó su dado, gastó uno, tiró la salvación y derribó al objetivo.
- **Lo que CAT borra se puede devolver.** No hay nada irrecuperable.
- **Hay una colisión que el diseño no preveía:** el Guerrero psiónico recibe la automatización del Pícaro.
- **Las animaciones funcionan en español** con cualquiera de las dos formas del diseño.

## 2. Comparación con Plutonium

Se compara con Plutonium **sin** su módulo de automatización. Se miran acciones, daño, salvación, alcance, consumo, usos, recuperación
y efectos.

| Resultado | Cosas |
| --- | --- |
| Igual | Longsword, Longbow, Chain Mail, Shield, Potion of Healing, Healer's Kit, Cloak of Protection, Wand of Magic Missiles, Fire Bolt, Fireball, Shield (conjuro), Hex, Misty Step, Bless, Rage, Second Wind, Agonizing Blast, Tough, Sharpshooter, Elf, Orc |
| Mejor en Roll2Go | Dagger of Venom (CD 15 fija, como dice el libro), Sneak Attack (gasta su uso por turno), Quickened Spell (gasta los puntos de Fuente de magia; en Plutonium, los suyos, que no tiene) |
| Diferencia menor | Combat Superiority y Psionic Power: Plutonium crea además un objeto con la reserva de dados y su tirada; Roll2Go pone la reserva en el rasgo, sin tirada |
| Falta o está mal | Trip Attack, Booming Blade, Summon Fey, +1 Longsword, Astral Elf |

**Las cinco que fallan:**

| Cosa | Qué pasa en Roll2Go | ¿Lo arregla la etapa 2 como estaba? |
| --- | --- | --- |
| Trip Attack | Solo texto. 5etools trae la salvación, el dado y el coste | Sí |
| Booming Blade | Sale como ataque de conjuro a distancia, que no lo es, y con reglas de 2024 siendo de Tasha (2014) | No |
| Summon Fey | Una acción sin invocación | No; CPR sí la da |
| +1 Longsword | Las variantes «+1» no existen en Roll2Go | No |
| Astral Elf | Su libro (AAG) no está cargado | No; es cargar un libro |

Otras diferencias, en todas las cosas:

- **Libro:** Plutonium escribe el libro en el objeto («PHB 2024») y Roll2Go lo deja vacío.
- **Reglas:** Roll2Go pone siempre 2024, también en libros de 2014. Afecta a la automatización, porque CAT busca por reglas.
- **Imágenes:** Plutonium pone en objetos y especies la imagen de 5etools, enlazada desde su web, y para conjuros y dotes una tabla propia
  por nombre. Roll2Go usa los iconos del compendio de dnd5e. En lo que no está en él sale un icono genérico.

Los costes del Guerrero psiónico salen de la misma reserva en Roll2Go. En Plutonium cada rasgo lleva la suya.

### 2.1. Después de la etapa 2

Repetido el 23 de diciembre de 2026 en «Roll2Go Pruebas», con los datos de 5etools de la versión que trae Plutonium.

| Cosa | Ahora |
| --- | --- |
| Trip Attack y las otras 19 maniobras | Completas. La de derribo pide salvación (CD de Fuerza o Destreza), tira el dado y lo gasta de Superioridad en combate |
| Metamagia | Conjuro acelerado gasta 2 puntos de Fuente de magia |
| Booming Blade | Ya no es un ataque de conjuro inventado: daño de trueno, con libro y reglas de Tasha (2014) |
| Astral Elf | Especie con sus seis rasgos por separado. 5etools no trae sus acciones: son texto. El libro ya estaba en el catálogo |
| Aasimar, dracónido | Un objeto por rasgo. Manos sanadoras y el aliento gastan su uso; hay un solo aliento |
| Summon Fey | Igual: acción sin invocación (etapa 3) |
| +1 Longsword | Funciona: ataque +1, daño +1, rareza y su animación |
| Libro y reglas | Cada objeto lleva los de su libro |
| Iconos | Todos cargan; el genérico solo sale donde el compendio no tiene uno, y es distinto según el tipo |

**48 personajes, uno por subclase del Manual:** ningún objeto no válido. 27 rasgos y conjuros dejan de estar «a mano» y uno pasa a estarlo:
Misty Wanderer, que ahora lanza un conjuro. Los
efectos llevan el nombre y el icono de su rasgo. Reimportar no cambia nada, y sobre una ficha hecha con la versión anterior conserva lo gastado.

## 3. Automatización con CAT

### 3.1. Qué reconoce

| Tipo | Distintos | Con automatización |
| --- | --- | --- |
| Rasgos y opciones de clase | 431 | 226 |
| Conjuros | 243 | 139 |
| Dotes | 77 | 24 |
| Rasgos de especie | 40 | 7 |
| Consumibles | 22 | 4 |
| Armaduras y equipo | 36 | 1 |
| Armas, herramientas, contenedores, botín, clases, subclases, especies y trasfondos | 245 | 0 |

Fuente que se elige: CPR 737, Midi-QoL 80, Gambit's 34.

### 3.2. Qué borra

Con 14 objetos de distinto tipo, unos 0,2 segundos cada uno. Todos conservaron id, nombre, equipado y el objeto al que sustituyen.

| Se pierde | ¿Estaba en el diseño? |
| --- | --- |
| Marcas de Roll2Go y de otros módulos, usos gastados, sintonización | Sí |
| Característica de lanzamiento de los conjuros (`system.ability`) | **No** |
| Requisitos del rasgo (`system.requirements`, `system.prerequisites.level`) | **No** |
| Carpeta: queda apuntando a la del compendio de CPR | **No** |
| Fey Ancestry (Midi-QoL): además cambian el texto y el tipo de rasgo | **No** |

El icono solo cambia cuando era el genérico: CPR pone uno propio.

### 3.3. Problemas encontrados

1. **Dos rasgos con el mismo nombre.** CAT ofrece para «Psionic Power» del Guerrero psiónico la versión del Puñal del alma: usos y
   dados de otra clase. Con Plutonium y su módulo de automatización pasa igual. La automatización dice para qué subclase es
   (`config.subclassIdentifier` y `scales[].classIdentifier`), así que se puede descartar.
2. **Un identificador de subclase distinto.** «Warrior of the Gods» espera `path-zealot` y Roll2Go usa otro. La escala del rasgo no se
   encontraría. En los 48 personajes solo aparece este caso.
3. **Superioridad en combate se llama de otra forma en CPR:** `superiority-dice`. Sin ese identificador, la maniobra se automatiza pero no
   ofrece ni gasta dados. Con él, todo funciona.
4. **CAT no avisa cuando falla.** Sin automatización, con una fuente que no existe o con el objeto ya borrado, devuelve `undefined` sin
   error. No crea ni borra nada, pero hay que mirar el objeto para saber si se aplicó.
5. **Un jugador no puede automatizar** con los ajustes de fábrica de CAT: el permiso es del director de juego. Se ha leído el ajuste; no se
   ha entrado como jugador.

### 3.4. En combate

| Prueba | Resultado |
| --- | --- |
| Tomar aliento | Tira 1d10 + 5 (11 de curación) y pasa de 3 a 2 usos |
| Espada larga con Ataque de derribo | Ofrece la maniobra al acertar, suma el dado, gasta uno (de 4 a 3), CD 14 de Fuerza, falla y cae derribado |
| Bola de fuego automatizada | Pide la plantilla, gasta el espacio, tira 8d6 y trae su propia animación. Cayó lejos de los objetivos, así que no hubo salvaciones |
| Bola de fuego sin automatizar | Plantilla, CD 11, salvaciones, mitad de daño al que la supera |

Midi-QoL venía sin configurar y no aplicaba el daño: se activó para la prueba y se dejó como estaba. Eso lo decide cada mesa.

### 3.5. Después de la etapa 3

Comprobado en «Roll2Go Pruebas» con CAT 0.1.11, CPR 2.1.11, Midi-QoL 14.7.1 y Gambit's 3.0.8.

| Prueba | Resultado |
| --- | --- |
| 48 personajes sin CAT, `main` contra la rama (2054 objetos) | Solo cambian los dos identificadores buscados: `path-zealot` y `superiority-dice` |
| Zelote 6, Maestro de batalla 5, Guerrero psiónico 5 con Puñal del alma 3 y Mago 5 | 10, 9, 10 y 7 automatizados, sin fallos; alrededor de 1 s por personaje |
| «Poder psiónico» con las dos subclases | Se automatiza el del Puñal del alma; el del Guerrero psiónico conserva sus 6 dados |
| Brujo elfo del Gran Primigenio 5 y Druida 7 | 9 y 7 automatizados; «Mente despierta» recibe la suya, no la del elfo del mismo nombre |
| «Keen Senses» del elfo | Se descarta: Midi-QoL solo tiene la de los monstruos |
| Reimportar sin cambios | 0 cambios y nada parece editado |
| Zelote de nivel 6 a 10 | 4 rasgos nuevos automatizados y todas las fórmulas de usos con valor |
| Página cerrada a mitad | 21 objetos antes y después; los 9 afectados se reponen y se automatizan otra vez |
| Fallo provocado en un rasgo | Queda idéntico a su copia y los otros 8 se automatizan |
| Automatización actualizada a mano desde CAT | Conserva la marca de Roll2Go y no cuenta como editado |
| Ataque de derribo al acertar con la espada | Gasta 1 de 4 dados y derriba al blanco |
| «Inmovilizar persona» (CPR) y «Risa horrible» (Gambit's) | Paralizado; derribado e incapacitado |
| «Actualizar Roll2Go» con un uso gastado de «Tomar aliento» | Lo propone: de 0 a 1 |

Para que el combate se resuelva solo hay que configurar Midi-QoL: tal como estaba en ese mundo, no comprueba impactos ni aplica daño. No se
ha comprobado con la cuenta de un jugador, solo con pruebas automáticas. Los cuadros de diálogo de CPR salen en inglés.

## 4. Animaciones

| Caso | Espada larga | Bola de fuego | Tomar aliento |
| --- | --- | --- | --- |
| Nombre en español, sin hacer nada | No | No | No |
| Forma 1: copiar en el objeto la animación de la tabla | Sí | Sí | Sí |
| Forma 2: nombre de la actividad en inglés | Sí | Sí | Sí |

**Se elige la forma 1.** La 2 cambia nombres que se ven en el chat y estropea los objetos con varias acciones, donde el nombre dice cuál es
cada una. La 1 ocupa unos 4 KB por objeto y no se entera si la tabla cambia hasta reimportar.

- Una animación puesta a mano gana a la forma 2. Con la 1 comparten sitio, así que hay que guardar qué puso Roll2Go para no pisarla.
- CAT borra la animación del objeto: esta se pone después de automatizar, y solo si la automatización no trae la suya.
- Sin D&D5e Animations la tabla tiene 33 entradas y casi nada se anima. Con él, 1289, con 1213 nombres distintos.

**Cobertura por nombre exacto en los 48 personajes:** conjuros 218 de 243, rasgos de clase 51 de 148, de subclase 92 de 307, objetos 43 de
223, opciones 2 de 58, dotes 3 de 80.

La prueba se hizo con la versión de JB2A de Patreon. Con la gratuita puede faltar alguna; no se ha comprobado.

### 4.1. Después de la etapa 4

Al final no se usa ninguna de las dos formas: Roll2Go da el nombre en inglés cuando Automated Animations avisa de que va a lanzar algo (§7 del
diseño). Comprobado en «Roll2Go Pruebas» con Automated Animations 8.0.7, D&D5e Animations 3.3.0 y JB2A de Patreon, con la ficha en español:

| Caso | Sin Roll2Go | Con Roll2Go |
| --- | --- | --- |
| Espada larga, al atacar | Nada | Espada |
| Rayo de escarcha | Rayo genérico naranja | Rayo de escarcha azul |
| Bola de fuego y Telaraña, al poner la plantilla | Nada | La suya |
| Concentración de Detectar magia | Nada | La suya, y desaparece al terminar |
| Espada con una animación puesta a mano | La puesta a mano | La puesta a mano; al quitarla, la de la tabla |
| Automatizado con CPR, CAT en «On & Override» | — | CAT frena la de Automated Animations |
| Automatizado con CPR, CAT en «On & Defer» | — | Se deja el nombre que se ve: no se duplica |
| Concentración de algo automatizado con CPR | Nada | Nada: la animación la pone CAT, si tiene |

La espada venía de una importación real; los conjuros se añadieron del compendio con la misma marca. Jugar no cambia ningún objeto importado.

**JB2A gratuita:** los cinco casos de la tabla se animan igual. De las 1243 entradas de las tablas que nombran un vídeo, encuentra 980
(con la de Patreon, 1216); no se ha mirado qué pasa al usar una de las que faltan.

**Cuenta de jugador** (tipo «Jugador», sin permiso para crear objetos ni subir archivos): importa su personaje entero, ataca con su animación y al
reimportar no hay cambios. No puede automatizar, y el módulo lo avisa: CAT solo deja al Gamemaster por defecto. Se probó con el archivo, no con el enlace.

Sin comprobar: con Automated Animations desactivado (entonces nadie lanza el aviso).

**Límite conocido:** Automated Animations busca trozos de palabra. Lo que en inglés no tiene animación conserva la que acierte mal el nombre español:
las «Herramientas de…» dan «Ram».

**Menores sin arreglar:** dos efectos del mismo nombre en un personaje animan los dos a la vez; y si se apaga un efecto cuando su objeto ya no
existe, su animación sigue hasta que se borra el efecto.

## 5. Qué cambia en el diseño

1. Escribir el libro y las reglas correctas en cada objeto (§5.1).
2. Descartar la automatización que es de otra subclase (§6).
3. Tabla corta de identificadores de CPR que no coinciden: `combat-superiority` → `superiority-dice` y la subclase del zelote (§6).
4. Devolver también característica de lanzamiento, requisitos, tipo de rasgo, texto y carpeta (§6).
5. Comprobar la marca de CAT después de aplicar, porque no avisa si falla (§6).
6. No convertir en ataque lo que no se entiende: Booming Blade (§5.2).
7. Animaciones sin pisar las del jugador (§7). La forma cambió en la etapa 4: ver §4.1.

Las armas y armaduras «+1», «+2» y «+3» están hechas: `docs/superpowers/specs/2026-12-23-objetos-mejorados-design.md`. Comprobado en «Roll2Go
Pruebas» con todo a +1: la espada larga pasa de +6 a +7 y su daño es `1d8 + 4 + 1`; la CA, de 18 a 20 con malla y escudo; al reimportar no hay
cambios, y al quitar la mejora vuelve a ser normal. dnd5e 6 guarda la rareza en `rarities`, una lista: con `rarity`, lo que viene del compendio la pierde.
Hoy nadie automatiza armas ni armaduras normales, así que devolver la mejora tras automatizar solo está en las pruebas automáticas.
