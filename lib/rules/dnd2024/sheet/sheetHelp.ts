/* Ayuda de la ficha: qué significa cada apartado, para quien empieza. Se abre al pulsar el nombre del personaje o el
   título de una caja (como los paneles de ayuda de la hoja de Roll20). Texto propio, en español.
   Formato: `**término**` se resalta; un bloque `list` es una lista de viñetas; `rule` es una línea separadora. */

export type HelpBlock = { text: string } | { list: string[] } | { rule: true };
export type HelpTopic = { title: string; blocks: HelpBlock[] };

export const SHEET_HELP = {
  personaje: {
    title: "Tu personaje",
    blocks: [
      { text: "El **nombre** es como se conoce a tu personaje en el mundo de juego." },
      { text: "Tu **clase** marca buena parte de lo que sabes hacer en una aventura. Un mago, por ejemplo, lanza conjuros que arrojan fuego o rayos; un guerrero no usa magia, pero domina las armas y la armadura." },
      { text: "La **especie** (elfo, enano, goliat…) y el **trasfondo** (acólito, criminal, soldado…) añaden rasgos, competencias y parte de tu historia antes de empezar a aventurar." },
      { text: "El **bonificador por competencia** depende solo de tu nivel de personaje, no de tu clase: todos los personajes del mismo nivel tienen el mismo. Se suma a todo aquello en lo que eres competente." },
      { text: "El **nivel** resume cuánta experiencia y poder tienes. Normalmente sube al reunir **puntos de experiencia**, aunque el DM puede usar otro sistema (por ejemplo, subir al terminar cada aventura). Por niveles, los aventureros suelen agruparse así:" },
      { list: [
        "**Primer escalón** (niveles 1 a 4): principiantes y aprendices.",
        "**Segundo escalón** (niveles 5 a 10): ya tienen fama en su región.",
        "**Tercer escalón** (niveles 11 a 16): figuras excepcionales, conocidas en su pueblo o reino.",
        "**Cuarto escalón** (niveles 17 a 20): leyendas cuyo nombre llega a otros continentes.",
      ] },
    ],
  },
  caracteristicas: {
    title: "Características y salvaciones",
    blocks: [
      { text: "Tus seis características, normalmente con una puntuación entre 3 y 18 (aunque pueden ir más allá), describen tus capacidades físicas y mentales:" },
      { list: [
        "**Fuerza (FUE)**: potencia física bruta.",
        "**Destreza (DES)**: agilidad, reflejos y precisión.",
        "**Constitución (CON)**: aguante y salud.",
        "**Inteligencia (INT)**: razonamiento y memoria.",
        "**Sabiduría (SAB)**: percepción e intuición.",
        "**Carisma (CAR)**: presencia y capacidad de influir en los demás.",
      ] },
      { text: "De cada puntuación sale un **modificador** (la caja «Mod»), que es lo que se suma a las tiradas. Casi todo en la ficha (habilidades, ataques, CA, CD de conjuros…) parte de estas seis cifras." },
      { rule: true },
      { text: "Una **tirada de salvación** (la caja «Salv.») es tu intento de librarte de algo dañino: esquivar una explosión, resistir un veneno o un hechizo. No sueles elegir hacerla: el DM te la pide cuando algo te amenaza. Si eres competente en una salvación (punto rojo), sumas tu bonificador por competencia." },
    ],
  },
  habilidades: {
    title: "Habilidades",
    blocks: [
      { text: "Cada **habilidad** es un aspecto concreto de una característica: Acrobacias depende de la Destreza, Arcanos de la Inteligencia, Persuasión del Carisma…" },
      { text: "Cuando intentas algo cuyo resultado es incierto, el DM te pide una **prueba** de la habilidad adecuada: tiras un d20 y sumas el valor de la caja." },
      { text: "El círculo de la derecha indica tu nivel de dominio:" },
      { list: [
        "**Sin competencia**: solo sumas el modificador de la característica.",
        "**Media competencia**: sumas la mitad del bonificador por competencia (redondeada hacia abajo).",
        "**Competencia**: sumas el bonificador por competencia completo.",
        "**Pericia**: sumas el doble del bonificador por competencia.",
      ] },
    ],
  },
  "ca-velocidad": {
    title: "Clase de armadura y velocidad",
    blocks: [
      { text: "La **clase de armadura** (CA) mide lo difícil que es acertarte. Quien te ataca tiene que igualar o superar tu CA con su tirada de ataque para golpearte. Suele depender de la armadura que llevas y de tu Destreza, pero rasgos, escudos y conjuros pueden cambiarla." },
      { text: "La **velocidad** es la distancia que puedes moverte en tu turno. Si tienes otras formas de moverte (nadar, trepar, volar), cada una puede tener su propia velocidad." },
    ],
  },
  defensas: {
    title: "Defensas",
    blocks: [
      { text: "Tu defensa más habitual es la **clase de armadura**, que decide si un ataque te alcanza. Una vez que te alcanza, otras defensas deciden cuánto daño recibes:" },
      { list: [
        "**Resistencia**: recibes la mitad del daño de ese tipo. Un enano, por ejemplo, resiste el daño de veneno.",
        "**Inmunidad**: ese tipo de daño (o ese estado) no te afecta en absoluto.",
        "**Vulnerabilidad**: lo contrario de la resistencia; recibes el doble del daño de ese tipo.",
      ] },
      { text: "Puede haber otras defensas especiales; cuando aparezcan, su rasgo explicará cómo funcionan." },
    ],
  },
  estados: {
    title: "Estados",
    blocks: [
      { text: "Un **estado** es una situación que te afecta durante un tiempo: estar asustado, apresado, envenenado, derribado… Suele provocarlo un ataque, un conjuro o el terreno." },
      { text: "Cada estado tiene sus propias reglas (por ejemplo, desventaja en ciertas tiradas o no poder moverte) y dura hasta que algo lo termina: el fin del conjuro, una salvación superada o un descanso." },
      { text: "El **agotamiento** es un estado con niveles: cada nivel empeora tus tiradas y tu velocidad, y se recupera poco a poco al descansar." },
    ],
  },
  sentidos: {
    title: "Sentidos",
    blocks: [
      { text: "Los **sentidos** son cómo percibes lo que te rodea: sobre todo la vista y el oído, pero también el olfato o el tacto." },
      { text: "Las **puntuaciones pasivas** (Percepción, Perspicacia e Investigación pasivas) son lo que notas sin buscarlo activamente: 10 más el valor de la habilidad. El DM las compara con la dificultad de lo que hay que notar." },
      { text: "Algunas criaturas tienen **sentidos especiales**: **visión en la oscuridad** (en luz tenue ves como con luz brillante y a oscuras como con luz tenue), **vista ciega**, **sentido sísmico** o **visión verdadera**, que permite ver lo invisible y atravesar ilusiones." },
    ],
  },
  competencias: {
    title: "Competencias e idiomas",
    blocks: [
      { text: "Ser **competente** en algo (un arma, un tipo de armadura, una herramienta, una habilidad) significa que te han entrenado en ello." },
      { text: "Sin competencia sueles sufrir penalizaciones: con una armadura que no dominas, por ejemplo, tienes desventaja en muchas tiradas y no puedes lanzar conjuros. Con competencia desaparecen esas pegas y, en muchos casos, sumas tu bonificador por competencia a la tirada." },
      { text: "Los **idiomas** que conoces son los que puedes hablar, leer y escribir." },
    ],
  },
  herramientas: {
    title: "Herramientas",
    blocks: [
      { text: "Las **herramientas**, igual que las habilidades, sirven para tareas concretas ligadas a una característica. Para forzar una cerradura, por ejemplo, el DM puede pedirte una prueba de Destreza con herramientas de ladrón." },
      { text: "Si eres competente con esa herramienta, sumas tu bonificador por competencia a la prueba; si no, solo sumas el modificador de la característica." },
    ],
  },
  recursos: {
    title: "Recursos",
    blocks: [
      { text: "Los **recursos** son capacidades, objetos y rasgos de uso limitado que vas gastando durante la partida: la Furia del bárbaro, los puntos de concentración del monje, pociones, munición…" },
      { text: "Algunos se recuperan con un **descanso corto** o **largo**; otros, como las flechas o los pergaminos, solo se reponen encontrándolos, fabricándolos o comprándolos." },
    ],
  },
  "puntos-golpe": {
    title: "Puntos de golpe",
    blocks: [
      { text: "Los **puntos de golpe** (PG) miden cuánto daño aguantas antes de caer. El daño los resta y la curación los devuelve, sin pasar del **máximo**." },
      { text: "Los **PG temporales** son un colchón que se gasta antes que los normales; no se suman entre sí ni se curan, y se pierden al terminar un descanso largo." },
      { text: "Si llegas a 0 PG caes **inconsciente** y empiezas a hacer **tiradas de salvación contra la muerte**." },
      { text: "Los **dados de golpe** se gastan durante un descanso corto para recuperar PG: tiras el dado y sumas tu modificador de Constitución. Un descanso largo te devuelve todos los PG y los dados de golpe gastados." },
    ],
  },
} satisfies Record<string, HelpTopic>;

export type HelpTopicId = keyof typeof SHEET_HELP;

/** Trozos de un texto con `**resaltados**`: los impares van resaltados. */
export const helpParts = (text: string) => text.split(/\*\*(.+?)\*\*/g);
