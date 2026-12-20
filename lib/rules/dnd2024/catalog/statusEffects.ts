// Efectos de la página Estados de Sistemas que no son estados del reglamento: los que dejan sobre una criatura los rasgos de
// clase y los conjuros del Manual del Jugador 2024. Resúmenes propios; el nombre, el libro y el texto completo salen del
// catálogo. Módulo puro.

/** Cómo le sienta a quien lo tiene. */
export type EffectTone = "advantage" | "disadvantage" | "neutral";
export type StatusEffect = {
  key: string;
  tone: EffectTone;
  summary: string;
  /** Clase del rasgo (`barbarian`); los conjuros no llevan. */
  classId?: string;
};

const feature = (key: string, tone: EffectTone, summary: string): StatusEffect =>
  ({ key: `classFeature:${key}`, tone, summary, classId: key.split("|")[1] });
const subfeature = (key: string, tone: EffectTone, summary: string): StatusEffect =>
  ({ key: `subclassFeature:${key}`, tone, summary, classId: key.split("|")[1] });
const spell = (name: string, tone: EffectTone, summary: string): StatusEffect => ({ key: `spell:${name}|xphb`, tone, summary });

export const STATUS_EFFECTS: StatusEffect[] = [
  // Rasgos de clase
  feature("rage|barbarian|xphb|1", "advantage", "Ventaja en las pruebas y salvaciones de Fuerza, daño adicional en los ataques con Fuerza y resistencia al daño contundente, cortante y perforante. No puedes lanzar conjuros ni concentrarte."),
  feature("reckless attack|barbarian|xphb|2", "neutral", "Tienes ventaja en los ataques con Fuerza, pero los ataques contra ti también tienen ventaja, hasta el principio de tu siguiente turno."),
  feature("bardic inspiration|bard|xphb|1", "advantage", "Tienes un dado de Inspiración bárdica. Una vez durante la próxima hora, cuando falles una prueba con d20, puedes tirarlo y sumarlo al resultado."),
  feature("turn undead|cleric|xphb|2", "disadvantage", "Muerto viviente asustado e incapacitado durante 1 minuto, que intenta alejarse del clérigo. Termina si recibe daño."),
  feature("wild shape|druid|xphb|2", "neutral", "Tienes la forma de una bestia conocida durante tantas horas como la mitad de tu nivel de druida. Termina si quedas incapacitado."),
  feature("studied attacks|fighter|xphb|13", "advantage", "Tras fallar un ataque contra una criatura, tienes ventaja en el siguiente ataque contra ella antes del final de tu próximo turno."),
  feature("superior defense|monk|xphb|18", "advantage", "Resistencia a todo el daño, excepto el de fuerza, durante 1 minuto o hasta quedar incapacitado."),
  feature("divine sense|paladin|xphb|3", "advantage", "Durante 10 minutos sabes dónde hay celestiales, infernales y muertos vivientes a 60 pies o menos, y detectas lo consagrado o profanado."),
  feature("aura of protection|paladin|xphb|6", "advantage", "Mientras estés dentro del aura del paladín, sumas su modificador por Carisma (mínimo +1) a tus tiradas de salvación."),
  feature("abjure foes|paladin|xphb|9", "disadvantage", "Asustado durante 1 minuto o hasta recibir daño. En tu turno solo puedes hacer una cosa: moverte, una acción o una acción adicional."),
  feature("aura of courage|paladin|xphb|10", "advantage", "Inmunidad al estado de asustado mientras estés dentro del Aura de protección del paladín."),
  feature("nature's veil|ranger|xphb|14", "advantage", "Tienes el estado de invisible hasta el final de tu siguiente turno."),
  feature("steady aim|rogue|xphb|3", "neutral", "Ventaja en tu siguiente ataque de este turno, pero tu velocidad es 0 hasta que termine."),
  feature("innate sorcery|sorcerer|xphb|1", "advantage", "Durante 1 minuto, la CD de tus conjuros de hechicero aumenta en 1 y tienes ventaja en sus tiradas de ataque."),
  // Rasgos de subclase
  subfeature("starry form|druid|xphb|stars|xphb|3", "advantage", "Cuerpo luminoso durante 10 minutos con los beneficios de una constelación: Arquero, Cáliz o Dragón."),
  subfeature("trance of order|sorcerer|xphb|clockwork|xphb|14", "advantage", "Durante 1 minuto, los ataques contra ti no pueden tener ventaja y, en tus pruebas con d20, un 9 o menos en el dado cuenta como un 10."),
  subfeature("bastion of law|sorcerer|xphb|clockwork|xphb|6", "advantage", "Protección con entre 1 y 5 dados d8. Cuando recibes daño, puedes gastar dados para reducirlo en lo que saques."),
  subfeature("arcane ward|wizard|xphb|abjurer|xphb|3", "advantage", "Una protección mágica con sus propios puntos de golpe recibe el daño en tu lugar."),
  subfeature("unbreakable majesty|bard|xphb|glamour|xphb|14", "advantage", "Durante 1 minuto, la primera vez en cada turno que una criatura te acierte debe superar una salvación de Carisma o su ataque falla."),
  subfeature("dragon wings|sorcerer|xphb|draconic|xphb|14", "advantage", "Alas dracónicas durante 1 hora: tienes una velocidad volando de 60 pies."),
  subfeature("eldritch strike|fighter|xphb|eldritch knight|xphb|10", "disadvantage", "Desventaja en la siguiente salvación contra un conjuro del guerrero que te golpeó, antes del final de su próximo turno."),
  subfeature("fiendish resilience|warlock|xphb|fiend|xphb|10", "advantage", "Resistencia a un tipo de daño elegido, que no sea de fuerza, hasta que elijas otro."),
  subfeature("corona of light|cleric|xphb|light|xphb|17", "disadvantage", "Dentro de la luz brillante del clérigo, tienes desventaja en las salvaciones contra su Resplandor del alba y sus conjuros de daño de fuego o radiante."),
  subfeature("sacred weapon|paladin|xphb|devotion|xphb|3", "advantage", "Durante 10 minutos sumas tu modificador por Carisma (mínimo +1) a los ataques con el arma elegida, que puede causar daño radiante."),
  subfeature("aura of devotion|paladin|xphb|devotion|xphb|7", "advantage", "Inmunidad al estado de hechizado mientras estés dentro del Aura de protección del paladín."),
  subfeature("peerless athlete|paladin|xphb|glory|xphb|3", "advantage", "Durante 1 hora tienes ventaja en Atletismo y Acrobacias, y tus saltos alcanzan 10 pies más."),
  subfeature("aura of alacrity|paladin|xphb|glory|xphb|7", "advantage", "Al entrar en el Aura de protección del paladín o empezar tu turno en ella, tu velocidad aumenta en 10 pies hasta el final de tu siguiente turno."),
  subfeature("nature's wrath|paladin|xphb|ancients|xphb|3", "disadvantage", "Apresado por enredaderas espectrales durante 1 minuto. Repites la salvación de Fuerza al final de cada uno de tus turnos."),
  subfeature("aura of warding|paladin|xphb|ancients|xphb|7", "advantage", "Resistencia al daño necrótico, psíquico y radiante mientras estés dentro del Aura de protección del paladín."),
  subfeature("vow of enmity|paladin|xphb|vengeance|xphb|3", "disadvantage", "El paladín tiene ventaja en las tiradas de ataque contra ti durante 1 minuto."),
  subfeature("cloak of shadows|monk|xphb|shadow|xphb|17", "advantage", "Durante 1 minuto eres invisible y puedes atravesar espacios ocupados. Termina si acabas tu turno en luz brillante."),
  // Conjuros que ayudan
  spell("aid", "advantage", "Tus puntos de golpe máximos y actuales aumentan en 5 durante 8 horas."),
  spell("armor of agathys", "advantage", "5 puntos de golpe temporales. Mientras te queden, quien te acierte cuerpo a cuerpo recibe 5 de daño de frío."),
  spell("barkskin", "advantage", "Tu clase de armadura no puede ser inferior a 17."),
  spell("beacon of hope", "advantage", "Ventaja en las salvaciones de Sabiduría y contra muerte, y cada curación te devuelve el máximo posible."),
  spell("blade ward", "advantage", "Quien te ataque resta 1d4 a su tirada de ataque."),
  spell("bless", "advantage", "Sumas 1d4 a tus tiradas de ataque y de salvación."),
  spell("blur", "advantage", "Los ataques contra ti tienen desventaja, salvo los de quien te perciba con visión ciega o visión verdadera."),
  spell("crusader's mantle", "advantage", "Mientras estés dentro del aura, tus impactos con armas o sin ellas causan 1d4 de daño radiante adicional."),
  spell("darkvision", "advantage", "Visión en la oscuridad hasta 150 pies durante 8 horas."),
  spell("death ward", "advantage", "La primera vez que fueras a quedar con 0 puntos de golpe, te quedas con 1. También evita una muerte instantánea."),
  spell("divine favor", "advantage", "Tus ataques con armas causan 1d4 de daño radiante adicional."),
  spell("enhance ability", "advantage", "Ventaja en las pruebas con la característica elegida."),
  spell("expeditious retreat", "advantage", "Puedes correr como acción adicional."),
  spell("feather fall", "advantage", "Caes a 60 pies por asalto y no sufres daño al aterrizar."),
  spell("fire shield", "advantage", "Resistencia al daño de frío o de fuego, y quien te acierte cuerpo a cuerpo de cerca recibe daño de las llamas."),
  spell("fly", "advantage", "Velocidad volando de 60 pies y puedes levitar. Si termina en el aire, caes."),
  spell("foresight", "advantage", "Ventaja en todas las pruebas con d20, y los ataques contra ti tienen desventaja."),
  spell("freedom of movement", "advantage", "El terreno difícil no te afecta y la magia no puede reducir tu velocidad, apresarte ni paralizarte."),
  spell("greater invisibility", "advantage", "Tienes el estado de invisible, aunque ataques o lances conjuros."),
  spell("guidance", "advantage", "Sumas 1d4 a las pruebas con la habilidad elegida."),
  spell("haste", "advantage", "Velocidad doble, +2 a la CA, ventaja en las salvaciones de Destreza y una acción más por turno, con límites. Al terminar, pierdes un turno."),
  spell("heroes' feast", "advantage", "Durante 24 horas tienes resistencia al daño de veneno, inmunidad a los estados de asustado y envenenado, y más puntos de golpe máximos."),
  spell("heroism", "advantage", "Inmunidad al estado de asustado y puntos de golpe temporales al principio de cada uno de tus turnos."),
  spell("holy aura", "advantage", "Mientras estés dentro del aura, tienes ventaja en todas las salvaciones y los ataques contra ti tienen desventaja."),
  spell("invisibility", "advantage", "Tienes el estado de invisible hasta que ataques, causes daño o lances un conjuro."),
  spell("jump", "advantage", "Una vez por turno puedes saltar hasta 30 pies gastando 10 pies de movimiento."),
  spell("longstrider", "advantage", "Tu velocidad aumenta en 10 pies durante 1 hora."),
  spell("mage armor", "advantage", "Sin armadura, tu CA base es 13 más tu modificador por Destreza."),
  spell("magic weapon", "advantage", "El arma tocada tiene +1 a las tiradas de ataque y de daño."),
  spell("mind blank", "advantage", "Inmunidad al daño psíquico y al estado de hechizado. Nadie puede leerte la mente ni localizarte con magia."),
  spell("mirror image", "advantage", "Tres duplicados ilusorios pueden recibir en tu lugar los ataques que te acierten."),
  spell("pass without trace", "advantage", "Mientras estés dentro del aura, +10 a Sigilo y no dejas huellas."),
  spell("protection from energy", "advantage", "Resistencia a un tipo de daño: ácido, frío, fuego, relámpago o trueno."),
  spell("protection from evil and good", "advantage", "Aberraciones, celestiales, elementales, feéricos, infernales y muertos vivientes tienen desventaja al atacarte y no pueden asustarte, hechizarte ni poseerte."),
  spell("protection from poison", "advantage", "Ventaja en las salvaciones contra el estado de envenenado y resistencia al daño de veneno."),
  spell("resistance", "advantage", "Una vez por turno, reduces en 1d4 el daño del tipo elegido."),
  spell("sanctuary", "advantage", "Quien te ataque o te lance un conjuro dañino debe superar antes una salvación de Sabiduría. Termina si atacas."),
  spell("see invisibility", "advantage", "Ves lo invisible como si fuera visible, y también el Plano Etéreo."),
  spell("shield", "advantage", "+5 a la CA hasta el principio de tu siguiente turno, y proyectil mágico no te daña."),
  spell("shield of faith", "advantage", "+2 a la CA."),
  spell("shillelagh", "advantage", "Atacas con el bastón o garrote usando tu aptitud mágica, y su dado de daño es un d8."),
  spell("spider climb", "advantage", "Te mueves por paredes y techos sin usar las manos, con una velocidad trepando igual a tu velocidad."),
  spell("stoneskin", "advantage", "Resistencia al daño contundente, cortante y perforante."),
  spell("tongues", "advantage", "Entiendes cualquier idioma y te entiende cualquiera que conozca al menos uno."),
  spell("true seeing", "advantage", "Visión verdadera hasta 120 pies."),
  spell("warding bond", "advantage", "+1 a la CA y a las salvaciones, y resistencia a todo el daño. El lanzador sufre el mismo daño que tú."),
  spell("water breathing", "advantage", "Puedes respirar bajo el agua durante 24 horas."),
  spell("water walk", "advantage", "Caminas sobre cualquier líquido como si fuera suelo firme."),
  // Conjuros que transforman, con cosas buenas y malas
  spell("enlarge/reduce", "neutral", "Tu tamaño aumenta o se reduce, y con él tu fuerza y el daño de tus armas."),
  spell("gaseous form", "neutral", "Eres una nube de niebla: solo te mueves volando a 10 pies, y no puedes atacar ni lanzar conjuros."),
  spell("polymorph", "neutral", "Tienes la forma y el perfil de una bestia hasta que termine el conjuro."),
  // Conjuros que perjudican
  spell("bane", "disadvantage", "Restas 1d4 a tus tiradas de ataque y de salvación."),
  spell("bestow curse", "disadvantage", "Maldición a elección del lanzador: desventaja con una característica, desventaja al atacarle, riesgo de perder tus acciones o más daño recibido."),
  spell("command", "disadvantage", "En tu próximo turno obedeces una orden de una palabra, como acercarte, detenerte o huir."),
  spell("compelled duel", "disadvantage", "Desventaja al atacar a quien no sea el lanzador, y no puedes alejarte de él más de 30 pies."),
  spell("confusion", "disadvantage", "Sin acciones adicionales ni reacciones. Al principio de cada turno, 1d10 decide qué haces."),
  spell("dominate person", "disadvantage", "Hechizado y bajo las órdenes del lanzador. Repites la salvación cada vez que recibes daño."),
  spell("faerie fire", "disadvantage", "Brillas: los ataques contra ti tienen ventaja si el atacante te ve, y no te beneficias de ser invisible."),
  spell("guiding bolt", "disadvantage", "El siguiente ataque contra ti antes del final del próximo turno del lanzador tiene ventaja."),
  spell("hex", "disadvantage", "El lanzador te causa 1d6 de daño necrótico adicional al acertarte, y tienes desventaja en las pruebas con una característica."),
  spell("hold person", "disadvantage", "Paralizado. Repites la salvación de Sabiduría al final de cada uno de tus turnos."),
  spell("hunter's mark", "disadvantage", "El lanzador te causa 1d6 de daño de fuerza adicional al acertarte y tiene ventaja para encontrarte."),
  spell("otto's irresistible dance", "disadvantage", "Hechizado y bailando: gastas todo tu movimiento en bailar y tienes desventaja en las tiradas de ataque."),
  spell("phantasmal killer", "disadvantage", "Desventaja en las pruebas de característica y en las tiradas de ataque, con más daño psíquico cada turno que falles la salvación."),
  spell("ray of enfeeblement", "disadvantage", "Desventaja en las pruebas con d20 de Fuerza, y restas 1d8 a tus tiradas de daño."),
  spell("ray of frost", "disadvantage", "Tu velocidad se reduce en 10 pies hasta el principio del siguiente turno del lanzador."),
  spell("sleep", "disadvantage", "Incapacitado y, si fallas la segunda salvación, inconsciente. Termina si recibes daño o alguien te despierta."),
  spell("slow", "disadvantage", "Velocidad a la mitad, −2 a la CA y a las salvaciones de Destreza, sin reacciones, y una acción o una acción adicional por turno."),
  spell("tasha's hideous laughter", "disadvantage", "Derribado e incapacitado por la risa. Repites la salvación al final de tu turno y cada vez que recibes daño."),
  spell("vicious mockery", "disadvantage", "Desventaja en tu próxima tirada de ataque antes de que acabe tu siguiente turno."),
];
