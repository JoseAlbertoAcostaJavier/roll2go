# Exportar a FoundryVTT como Plutonium, etapa 1: comparar y probar — Plan de implementación

> **Para agentes:** SUB-SKILL OBLIGATORIA: usar superpowers:executing-plans para ejecutar este plan tarea a tarea. Los pasos usan
> casillas (`- [ ]`).

**Objetivo:** saber con datos reales en qué se diferencia lo que importa Roll2Go de lo que importa Plutonium, y si CAT y las
animaciones funcionan como supone el diseño, antes de construir nada encima.

**Arquitectura:** es una medición, no una función. Los scripts viven en la carpeta temporal y no entran en el repositorio; lo que
queda es un informe y el diseño corregido.

**Diseño:** `docs/superpowers/specs/2026-12-23-foundry-como-plutonium-design.md`, §2, §6, §7 y §9.1.

## Condiciones globales

- Rama `feat/foundry-5etools`. Aquí no se cambia código del módulo ni de la web.
- Solo en el mundo «Roll2Go Pruebas». Antes de cada paso que escribe se comprueba `game.world.id === "roll2go-pruebas"`.
- Se guarda la lista de módulos activos antes de tocarla, y al terminar se deja como estaba. No se instala ni se actualiza nada.
- Los personajes se construyen con datos de 5etools, no con los del usuario. No se escribe en la base de datos.
- Del código de Plutonium no se copia nada. Se usa su API pública y se observa el resultado.
- Los datos de 5etools se leen de la copia que trae Plutonium.

## Lista de comparación (30)

| Grupo | Cosas |
| --- | --- |
| Armas y armaduras | Longsword, Longbow, Chain Mail, Shield |
| Objetos | Potion of Healing, Healer's Kit, Longsword +1, Cloak of Protection, Wand of Magic Missiles |
| Conjuros | Fire Bolt, Fireball, Shield, Hex, Booming Blade, Misty Step, Bless, Summon Fey |
| Rasgos | Rage, Second Wind, Sneak Attack, Combat Superiority, Psionic Power |
| Opciones | Trip Attack, Agonizing Blast, Quickened Spell |
| Dotes | Sharpshooter, Tough |
| Especies | Elf y Orc (Manual de 2024), Astral Elf (libro que no está cargado en Roll2Go) |

Si alguna no existe en los datos de 2024, se cambia por otra del mismo grupo y se apunta.

---

### Task 1: Preparar el mundo de pruebas

- [x] Guardar en un archivo los módulos activos y los ajustes que se vayan a cambiar.
- [x] Activar Plutonium, su módulo de automatización, CAT, CPR, Gambit's Premades, Midi-QoL, DAE, Automated Animations, D&D5e
  Animations, JB2A, Sequencer y lo que cada uno exija.
- [x] Recargar. **Se acepta si** el mundo abre y cada módulo está activo. Los errores de consola al arrancar se apuntan.

### Task 2: Importar la lista con los dos

- [x] **Roll2Go:** construir exportaciones con esas cosas a partir de los datos de 5etools, importarlas y guardar el JSON de cada objeto.
- [x] **Plutonium:** importar las mismas en otro personaje, con su API o su ventana si la API no llega, y guardar el JSON. Una vez con su
  módulo de automatización desactivado y otra activado.
- [x] **Se acepta si** las 30 tienen resultado en los dos lados o consta por qué no.

### Task 3: Comparar

- [x] Por cada cosa: número y tipo de acciones, daño, salvación, alcance, consumo, usos y recuperación, efectos, icono e identificador. Se
  ignoran ids, fechas, texto y marcas.
- [x] Clasificar cada diferencia: falta en Roll2Go, sobra, es distinta sin importancia, o Roll2Go lo hace mejor.
- [x] Contar cuántas arregla la etapa 2 tal como está diseñada y cuáles no están previstas.

### Task 4: Probar CAT sobre objetos de Roll2Go

- [x] ¿Reconoce los objetos importados por Roll2Go? Cuántos de los 48 personajes de prueba y de qué fuente. Es la cifra real que sustituye
  a la estimación del §2.
- [x] Aplicar en unos diez, uno de cada tipo, y apuntar qué campos se pierden: marcas, usos, sintonización, icono, nombre y texto.
- [x] Usar en combate una maniobra, un rasgo con usos y un conjuro con salvación.
- [x] Provocar un fallo (identificador que no existe, objeto borrado) y ver qué devuelve.
- [ ] Entrar como jugador dueño del personaje y comprobar si puede aplicar automatizaciones. (No se hizo: se leyó el permiso de CAT, que es del director de juego.)

### Task 5: Probar las animaciones

- [x] Con nombre en español y sin hacer nada: confirmar que no se anima.
- [x] Forma 1: copiar en el objeto la animación de la tabla. Forma 2: nombre de la actividad en inglés. Probar las dos con Espada larga, Bola
  de fuego y Tomar aliento.
- [x] Elegir una, con su motivo, y comprobar que respeta una animación puesta a mano.

### Task 6: Informe y cierre

- [x] Escribir `docs/audits/2026-12-foundry-plutonium.md` con las tablas de las tareas 3 a 5.
- [x] Corregir el diseño donde los datos lo contradigan (§2, §5, §6 y §7).
- [x] Borrar los personajes creados y dejar los módulos y ajustes como estaban.
- [x] Commit `docs: comparación con Plutonium` y propuesta del plan de la etapa 2.

**Cuándo parar y preguntar:** si CAT no reconoce los objetos de Roll2Go, si pierde algo que no se pueda devolver, o si Plutonium hace la
mayoría de las cosas de una forma que el diseño no prevé.
