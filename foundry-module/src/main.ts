// Entrada del módulo: ajustes y el icono de Roll2Go en la ficha de los personajes.
import { animateInEnglish } from "./automate/animations";
import { keepMark, rehash } from "./automate/run";
import { MODULE_ID } from "./convert/context";
import { Importer } from "./ui/importer";

const ICON = `modules/${MODULE_ID}/assets/roll2go.svg`;
const label = () => game.i18n.localize("ROLL2GO.open");
const canImport = (actor: FoundryActor | undefined): actor is FoundryActor => actor?.type === "character" && actor.isOwner;

Hooks.once("init", () => {
  // Ajustes de este navegador: ninguno lleva la clave de un enlace
  for (const [key, type, value] of [["sources", Object, {}], ["origins", Array, []], ["options", Object, {}]] as const) {
    game.settings.register(MODULE_ID, key, { scope: "client", config: false, type, default: value });
  }
});

Hooks.on("preUpdateItem", keepMark);
Hooks.on("updateItem", (item: FoundryItem, _changes: unknown, options: Record<string, unknown>, userId: string) => void rehash(item, options, userId === game.user.id));

Hooks.on("AutomatedAnimations-WorkflowStart", animateInEnglish);

// dnd5e 6 guarda los botones de los módulos en el menú «⋮»: además de ahí, el icono va en la cabecera, a la vista
Hooks.on("renderActorSheetV2", (sheet: { actor?: FoundryActor; element: HTMLElement }) => {
  const header = sheet.element.querySelector(".window-header");
  const { actor } = sheet;
  if (!header || !canImport(actor) || header.querySelector(".roll2go-open")) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "header-control icon roll2go-open";
  button.dataset.tooltip = label();
  button.setAttribute("aria-label", label());
  const image = document.createElement("img");
  image.src = ICON;
  image.alt = "";
  button.append(image);
  button.addEventListener("click", () => Importer.open(actor));
  // La cabecera se arrastra: un doble clic en el botón no debe plegar la ventana
  button.addEventListener("dblclick", (e) => e.stopPropagation());
  const close = header.querySelector('[data-action="toggleControls"], [data-action="close"]');
  header.insertBefore(button, close);
});

Hooks.on("getHeaderControlsActorSheetV2", (sheet: { actor?: FoundryActor }, controls: Record<string, unknown>[]) => {
  const { actor } = sheet;
  if (!canImport(actor) || controls.some((c) => c.action === "roll2goImport")) return;
  controls.push({ action: "roll2goImport", icon: "fa-solid fa-dice-d20", label: "ROLL2GO.open", onClick: () => Importer.open(actor) });
});
