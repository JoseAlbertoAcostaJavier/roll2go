// La ventana de importación, una por personaje. Guarda el estado y llama a las piezas: leer, emparejar, planear y aplicar.
import type { FoundryExport } from "@/lib/shared/foundryExport";
import { applyPlan } from "../apply";
import { automator, isWorking, scaler, sourceLabel } from "../automate/cat";
import { liveSource, withAutomation } from "../automate/plan";
import { automatable, automate, refreshScales } from "../automate/run";
import { compare, expectedValues, readValues, type Difference } from "../check";
import { isRec, MODULE_ID } from "../convert/context";
import type { Change, ChangeKind } from "../diff";
import { foundryLibrary } from "../library";
import { matchAll } from "../match/match";
import { initialSections, recall, remember } from "../memory";
import { buildPlan, DEFAULT_OPTIONS, type Blocked, type ImportOptions, type ImportPlan, type ReportLine } from "../plan";
import { hash } from "../fingerprint";
import { takeSnapshot } from "../snapshot";
import type { Rec } from "../types";
import { nextSynced, pushState, PUSH_SECTIONS, syncedOf, type PushLine, type PushSection, type PushState } from "../push";
import { fetchCharacter, fetchPortrait, pushChanges } from "../read/client";
import { linkText, parseLink, type Link } from "../read/link";
import { parseFile } from "../read/validate";
import { SECTIONS, type Section } from "../types";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;
const t = (key: string) => game.i18n.localize(`ROLL2GO.${key}`);
const tf = (key: string, data: Record<string, string | number>) => game.i18n.format(`ROLL2GO.${key}`, data);
const setting = <T>(key: string) => game.settings.get(MODULE_ID, key) as T;
const saveSetting = (key: string, value: unknown) => game.settings.set(MODULE_ID, key, value);

type Tab = "import" | "push" | "advanced" | "help";
type Subtab = "main" | "options" | "sources";
type Source = { id: string; enabled: boolean };
type Options = ImportOptions;
type Message = { kind: "error" | "info" | "success"; text: string };

const OPTIONS = ["spanish", "compendiumIcons", "automate", "keepEdited", "usePrepared", "removeMissing", "restoreDeleted"] as const;
const CHANGE_KINDS: ChangeKind[] = ["create", "update", "remove", "keepEdited", "keepMissing", "skipDeleted"];
const DEFAULT_PACKS = [/^dnd-players-handbook\./, /^dnd5e\.(?:classes|origins|feats|spells|equipment)24$/];
const isDefault = (id: string) => DEFAULT_PACKS.some((re) => re.test(id));
const SUPPORTED = { major: "6", minor: "1" };

/** Compendios de objetos a la vista: los guardados, en su orden, y después los nuevos. */
function loadSources(): Source[] {
  const packs = [...game.packs].filter((p) => p.documentName === "Item" && p.visible && (!p.metadata.system || p.metadata.system === "dnd5e")).map((p) => p.collection);
  const saved = (setting<Record<string, Source[]>>("sources")[game.world.id] ?? []).filter((s) => packs.includes(s.id));
  const fresh = packs.filter((id) => !saved.some((s) => s.id === id)).map((id) => ({ id, enabled: isDefault(id) }));
  return [...saved, ...fresh.sort((a, b) => Number(b.enabled) - Number(a.enabled) || Number(/^dnd-/.test(b.id)) - Number(/^dnd-/.test(a.id)))];
}

export class Importer extends HandlebarsApplicationMixin(ApplicationV2) {
  static readonly #open = new Map<string, Importer>();

  static open(actor: FoundryActor): void {
    const app = this.#open.get(actor.id) ?? new Importer(actor);
    this.#open.set(actor.id, app);
    if (app.rendered) app.bringToFront();
    else void app.render(true);
  }

  static override DEFAULT_OPTIONS = {
    classes: ["roll2go-importer", "standard-form"],
    tag: "div",
    window: { icon: "fa-solid fa-dice-d20", resizable: true },
    position: { width: 720, height: "auto" },
    actions: {
      // «tab» lo reserva FoundryVTT para sus propias pestañas
      pickTab: Importer.#onTab, pickSubtab: Importer.#onSubtab, read: Importer.#onRead, import: Importer.#onImport, move: Importer.#onMove,
      forget: Importer.#onForget, toggleReport: Importer.#onToggleReport, report: Importer.#onDownloadReport,
      push: Importer.#onPush, saveUpdateKey: Importer.#onSaveUpdateKey, forgetUpdateKey: Importer.#onForgetUpdateKey,
    },
  };
  static override PARTS = { body: { template: `modules/${MODULE_ID}/templates/importer.hbs`, scrollable: [".r2g-scroll"] } };

  readonly #actor: FoundryActor;
  #tab: Tab = "import";
  #subtab: Subtab = "main";
  #linkText = "";
  #link: Link | null = null;
  #data: FoundryExport | null = null;
  #matched: Awaited<ReturnType<typeof matchAll>> | null = null;
  #portrait: Blob | null = null;
  #portraitUrl: string | null = null;
  #sections: Set<Section>;
  #options: Options;
  #sources: Source[];
  #busy = false;
  #message: Message | null = null;
  #showReport = false;
  /** Con un enlace recordado, se lee solo al abrir, una vez. */
  #autoRead: boolean;
  #done: { report: ReportLine[]; differences: Difference[]; changes: Change[]; keepDamage: number | null } | null = null;
  /** Clave de actualización de Roll2Go: solo en este navegador. */
  #updateKey: string;
  #pushSections = new Set<PushSection>(PUSH_SECTIONS);
  /** Casillas de cambios que el jugador ha cambiado respecto a lo propuesto. */
  #pushPicks = new Map<string, boolean>();
  /** El plan solo se rehace si cambian los datos, las casillas, las opciones o la ficha: cuesta y se pinta a menudo. */
  #planMemo: { key: string; value: ImportPlan | Blocked } | null = null;
  #matchVersion = 0;

  constructor(actor: FoundryActor) {
    super({ id: `${MODULE_ID}-${actor.id}` });
    this.#actor = actor;
    const memory = recall(game.world.id, actor.id);
    this.#linkText = memory.link ?? "";
    this.#autoRead = !!memory.link;
    this.#updateKey = memory.updateKey ?? "";
    const imported = isRec(actor.flags[MODULE_ID]) && typeof actor.flags[MODULE_ID].characterId === "string";
    this.#sections = new Set(initialSections(memory.sections, imported));
    if (!game.user.can("FILES_UPLOAD")) this.#sections.delete("image");
    this.#options = { ...DEFAULT_OPTIONS, ...setting<Partial<Options>>("options") };
    this.#sources = loadSources();
  }

  override get title(): string {
    return tf("title", { name: this.#actor.name });
  }

  // ---------- plan ----------

  #plan(): ImportPlan | Blocked | null {
    if (!this.#data || !this.#matched) return null;
    // Los datos del libro vienen de fuera: si algo no se puede convertir, se dice, en lugar de dejar la ventana sin pintar
    try {
      const key = [this.#matchVersion, this.#data.exportedAt, [...this.#sections].sort().join(), JSON.stringify(this.#options),
        hash(JSON.stringify(this.#actor.toObject()))].join("|");
      if (this.#planMemo?.key !== key) this.#planMemo = { key, value: this.#buildPlan(this.#data, this.#matched) };
      return this.#planMemo.value;
    } catch (err) {
      console.error("Roll2Go Importer |", err);
      this.#data = null;
      this.#matched = null;
      this.#fail(tf("errors.invalid", { detail: err instanceof Error ? err.message : String(err) }));
      return null;
    }
  }

  #buildPlan(data: FoundryExport, matched: Awaited<ReturnType<typeof matchAll>>): ImportPlan | Blocked {
    return buildPlan({
      data, matched, sections: this.#sections, options: this.#options, makeId: () => foundry.utils.randomID(),
      actor: takeSnapshot(this.#actor),
    });
  }

  async #match(): Promise<void> {
    if (!this.#data) return;
    const packs = this.#sources.filter((s) => s.enabled).map((s) => s.id);
    this.#matched = await matchAll(this.#data, foundryLibrary(packs));
    this.#matchVersion++;
  }

  async #use(data: FoundryExport): Promise<void> {
    this.#data = data;
    this.#done = null;
    await this.#match();
  }

  #fail(text: string): void {
    this.#message = { kind: "error", text };
  }

  // Muestra «Leyendo…» mientras dura `work`; cualquier fallo inesperado se dice
  async #run(work: () => Promise<void>): Promise<void> {
    if (this.#busy) return;
    this.#busy = true;
    this.#message = null;
    try {
      await this.render();
      await work();
    } catch (err) {
      console.error("Roll2Go Importer |", err);
      this.#fail(t("errors.unexpected"));
    } finally {
      this.#busy = false;
      if (this.rendered) await this.render();
    }
  }

  // ---------- leer ----------

  async #isTrusted(origin: string): Promise<boolean> {
    const origins = setting<string[]>("origins");
    if (origins.includes(origin)) return true;
    // `origin` sale de `URL`: no puede llevar HTML
    const ok = await DialogV2.confirm({ window: { title: t("newOrigin.title") }, content: `<p>${tf("newOrigin.text", { origin })}</p>` });
    if (ok) await saveSetting("origins", [...origins, origin]);
    return !!ok;
  }

  #reset(): void {
    this.#data = null;
    this.#matched = null;
    this.#link = null;
    this.#done = null;
    this.#setPortrait(null);
  }

  #setPortrait(blob: Blob | null): void {
    if (this.#portraitUrl) URL.revokeObjectURL(this.#portraitUrl);
    this.#portrait = blob;
    this.#portraitUrl = blob && URL.createObjectURL(blob);
  }

  async #readLink(): Promise<void> {
    this.#reset();
    const link = parseLink(this.#linkText);
    if (typeof link === "string") {
      if (link !== "empty") this.#fail(t(`errors.${link}`));
      return;
    }
    if (!(await this.#isTrusted(link.origin))) return;
    const result = await fetchCharacter(link);
    if (!result.ok) {
      this.#fail(tf(`errors.${result.error}`, { origin: link.origin, detail: result.detail ?? "" }));
      return;
    }
    this.#link = link;
    if (result.data.character.hasPortrait) this.#setPortrait(await fetchPortrait(link));
    await this.#use(result.data);
    this.#remember();
  }

  async #readFile(file: File): Promise<void> {
    this.#reset();
    const result = parseFile(await file.text());
    if (!result.ok) {
      this.#fail(tf(`errors.${result.error}`, { origin: "", detail: result.detail ?? "" }));
      return;
    }
    await this.#use(result.data);
    this.#tab = "import";
  }

  #remember(): void {
    // Lo que no se sabe ahora (el enlace, si no se ha leído) se queda como estaba
    remember(game.world.id, this.#actor.id, {
      ...recall(game.world.id, this.#actor.id), ...(this.#link ? { link: linkText(this.#link) } : {}), sections: [...this.#sections], ...(this.#updateKey ? { updateKey: this.#updateKey } : {}),
    });
  }

  // ---------- actualizar Roll2Go ----------

  /** Lo que ha cambiado en esta ficha respecto a lo que exportó Roll2Go. */
  #pushState(): PushState {
    if (!this.#data || !this.#isSameCharacter()) return { lines: [], values: {} };
    const source = this.#actor.toObject() as { flags?: Rec; items?: Rec[] };
    const items = (source.items ?? []).map((i) => ({
      id: String(i._id), type: String(i.type), name: String(i.name), flags: (i.flags ?? {}) as Rec, system: (i.system ?? {}) as Rec,
    }));
    return pushState({ flags: source.flags ?? {}, system: this.#actor.system, statuses: [...this.#actor.statuses], items }, this.#data, takeSnapshot(this.#actor));
  }

  #picked = (l: PushLine) => this.#pushSections.has(l.section) && (this.#pushPicks.get(l.id) ?? l.checked);

  /** Apunta en el personaje cómo quedan las dos fichas, para saber después qué cambió en la mesa y qué en la web. */
  async #saveSynced(declined?: ReadonlySet<string>): Promise<void> {
    const synced = nextSynced(this.#pushState(), syncedOf(this.#actor), declined);
    // Como texto: las claves llevan puntos y FoundryVTT los tomaría como niveles
    await this.#actor.update({ [`flags.${MODULE_ID}.synced`]: JSON.stringify(synced) });
  }

  async #push(): Promise<void> {
    const data = this.#data;
    if (!data || !this.#link) return this.#fail(t("push.needLink"));
    if (!this.#updateKey) return this.#fail(t("push.noKey"));
    const shown = this.#pushState().lines.filter((l) => this.#pushSections.has(l.section));
    const chosen = shown.filter(this.#picked);
    const declined = new Set(shown.filter((l) => !this.#picked(l)).map((l) => l.id));
    if (!chosen.length) {
      this.#message = { kind: "info", text: t("push.nothing") };
      return;
    }
    const result = await pushChanges(this.#link, this.#updateKey, data.character.updatedAt, chosen.map((l) => l.change));
    if (!result.ok) {
      if (result.error === "changed") {
        // Roll2Go cambió entre medias: se vuelve a leer y se enseñan las diferencias otra vez, sin enviar nada
        this.#pushPicks.clear();
        await this.#readLink();
        if (this.#data) this.#message = { kind: "info", text: t("push.changed") };
        return;
      }
      return this.#fail(tf(`push.errors.${result.error}`, { origin: this.#link.origin, detail: result.detail ?? "" }));
    }
    // Los objetos nuevos llevan ya su línea de Roll2Go: la próxima importación los reconoce y no los duplica
    const lines = Object.values(result.added);
    for (const [temp, line] of Object.entries(result.added)) {
      const item = this.#actor.items.get(temp);
      if (item) await (item as unknown as { update(d: Rec): Promise<unknown> }).update({
        [`flags.${MODULE_ID}`]: { instanceId: line, section: item.type === "weapon" ? "weapons" : "gear", pushed: true },
      });
    }
    const mark = isRec(this.#actor.flags[MODULE_ID]) ? this.#actor.flags[MODULE_ID] : {};
    const known = Array.isArray(mark.lines) ? (mark.lines as string[]) : [];
    await this.#actor.update({ [`flags.${MODULE_ID}.updatedAt`]: result.updatedAt, [`flags.${MODULE_ID}.lines`]: [...new Set([...known, ...lines])] });
    this.#pushPicks.clear();
    await this.#readLink();
    const done = tf("push.done", { count: chosen.length });
    if (!this.#data) {
      // Se guardó, pero no se ha podido volver a leer: se dicen las dos cosas
      this.#message = { kind: "info", text: `${done} ${this.#message?.text ?? ""}` };
      return;
    }
    await this.#saveSynced(declined);
    this.#message = { kind: "success", text: done };
  }

  // ---------- importar ----------

  async #import(): Promise<void> {
    const plan = this.#plan();
    const data = this.#data;
    if (!plan || !data) return;
    if ("blocked" in plan) {
      this.#fail(t(`blocked.${plan.blocked}`));
      return;
    }
    const again = this.#isSameCharacter();
    const origin = { characterId: data.character.id, url: data.character.url, updatedAt: data.character.updatedAt };
    const result = await applyPlan(this.#actor, plan, origin, this.#sections.has("image") ? this.#portrait : null);
    if (!result.ok) {
      this.#fail(result.error === "busy" ? t("errors.busy") : tf(result.restored ? "errors.restored" : "errors.notRestored", { detail: result.error }));
      return;
    }
    const { failed, text } = await this.#automate();
    const differences = compare(expectedValues(data.expected), readValues(this.#actor), this.#sections);
    await this.#saveSynced();
    this.#done = { report: withAutomation(plan.report, this.#automated(), new Set(failed)), differences, changes: plan.changes, keepDamage: plan.keepDamage };
    this.#message = { kind: "success", text: tf(again ? "updated" : "done", { name: data.character.name }) + (result.portraitFailed ? ` ${t("errors.portrait")}` : "") + text };
    this.#remember();
    // Con la ventana abierta, lo que cambia jugando deja de estar marcado, como al volver a abrirla
    this.#sections = new Set(initialSections([...this.#sections], true));
  }

  /** Automatiza lo importado, si se ha pedido y se puede. Que falle no estropea la importación: solo se dice. */
  async #automate(): Promise<{ failed: string[]; text: string }> {
    const cat = automator();
    try {
      if (!this.#options.automate || typeof cat === "string") {
        const scales = scaler();
        if (scales) await refreshScales(this.#actor, scales);
        return { failed: [], text: "" };
      }
      const { failed } = await automate(this.#actor, cat);
      return { failed, text: failed.length ? ` ${tf("automation.failed", { count: failed.length })}` : "" };
    } catch (err) {
      console.error("Roll2Go Importer |", err);
      return { failed: [], text: ` ${t("automation.stopped")}` };
    }
  }

  /** Quién automatiza cada objeto importado de la ficha, por su `instanceId`. `except`: ids que se van a sustituir. */
  #automated(except: ReadonlySet<string> = new Set()): Map<string, string> {
    return new Map([...takeSnapshot(this.#actor).items.values()].flatMap((i) => {
      const source = liveSource(i.flags);
      return source && isWorking(source) && !except.has(i.id) ? [[i.instanceId, source]] : [];
    }));
  }

  /** La ficha ya es del personaje leído: importar es actualizarla. */
  #isSameCharacter(): boolean {
    const mark = this.#actor.flags[MODULE_ID];
    return !!this.#data && isRec(mark) && mark.characterId === this.#data.character.id;
  }

  // ---------- pintar ----------

  override async _prepareContext(): Promise<Record<string, unknown>> {
    const plan = this.#done ? null : this.#plan();
    const blocked = plan && "blocked" in plan ? plan.blocked : null;
    const ready = plan && !("blocked" in plan) ? plan : null;
    const report = this.#done?.report
      ?? (ready ? withAutomation(ready.report, this.#automated(new Set([...ready.update, ...ready.create].map((i) => String(i._id)))), new Set()) : []);
    const automated = report.filter((r) => r.status === "automated").length;
    const cat = automator();
    const unavailable = typeof cat === "string" ? cat : null;
    const noChanges = !!ready && this.#isSameCharacter() && !ready.create.length && !ready.update.length && !ready.remove.length && !ready.play.length;
    // Sin cambios también se puede automatizar lo que se importó antes de tener CAT
    const pending = noChanges && this.#options.automate && typeof cat !== "string" ? automatable(this.#actor, cat).length : 0;
    const manual = report.filter((r) => r.status === "manual");
    const manualIn = (s: Section) => manual.filter((r) => r.section === s).length;
    const canUpload = game.user.can("FILES_UPLOAD");
    const [major, minor] = game.system.version.split(".");
    const x = this.#data;
    const nameOf = (id: string | null) => {
      const e = x?.entries.find((y) => y.instanceId === id);
      return e ? (this.#options.spanish && e.nameEs) || e.name : (id ?? "");
    };
    return {
      rootId: this.id, tabs: (["import", "push", "advanced", "help"] as Tab[]).map((id) => ({ id, label: t(`tabs.${id}`), active: id === this.#tab })),
      subtabs: (["main", "options", "sources"] as Subtab[]).map((id) => ({ id, label: t(`subtabs.${id}`), active: id === this.#subtab })),
      isImport: this.#tab === "import", isPush: this.#tab === "push", ...(this.#tab === "push" ? this.#pushContext() : {}), isAdvanced: this.#tab === "advanced", isHelp: this.#tab === "help",
      isMain: this.#subtab === "main", isOptions: this.#subtab === "options", isSources: this.#subtab === "sources",
      link: this.#linkText, linkOk: !!this.#link, busy: this.#busy, message: this.#message, portrait: this.#portraitUrl,
      character: x && {
        name: x.character.name, id: x.character.id,
        line: x.classes.map((c) => `${nameOf(c.instanceId)} ${c.level}${c.subclass ? ` (${nameOf(c.subclass)})` : ""}`).join(" / "),
      },
      sections: SECTIONS.map((id) => ({
        id, label: t(`sections.${id}`), checked: this.#sections.has(id), disabled: id === "image" && !canUpload, manual: manualIn(id) || "",
      })),
      options: OPTIONS.map((id) => {
        const off = id === "automate" && unavailable;
        return { id, label: t(`options.${id}`), hint: off ? t(`automation.${off}`) : t(`options.${id}Hint`), checked: this.#options[id] && !off, disabled: !!off };
      }),
      sources: this.#sources.map((s, i) => ({
        ...s, label: game.packs.get(s.id)?.metadata.label ?? s.id, first: i === 0, last: i === this.#sources.length - 1,
      })),
      noSources: this.#sources.every((s) => !s.enabled),
      blocked: blocked && t(`blocked.${blocked}`), canImport: !!plan && !blocked && !this.#busy && this.#sections.size > 0,
      unsupported: major === SUPPORTED.major && minor !== SUPPORTED.minor ? tf("version", { version: game.system.version }) : null,
      warnings: ready ? [
        ...ready.warnings.map((w) => t(`warnings.${w}`)),
        // Sin CAT no hay nada que avisar; con él, quien espera que se automatice tiene que saber por qué no
        ...(this.#options.automate && (unavailable === "permission" || unavailable === "version") ? [t(`automation.${unavailable}`)] : []),
      ] : [],
      summary: !report.length ? null
        : automated ? tf("summaryAutomated", { automated, complete: report.length - manual.length - automated, manual: manual.length })
          : tf("summary", { complete: report.length - manual.length, manual: manual.length }),
      showReport: this.#showReport,
      report: SECTIONS.map((s) => ({
        label: t(`sections.${s}`),
        lines: report.filter((r) => r.section === s).map((r) => ({ name: r.name, manual: r.status === "manual", by: r.by ? tf("automatedBy", { source: sourceLabel(r.by) }) : null, reasons: r.reasons.map((k) => t(`reasons.${k}`)).join(" ") })),
      })).filter((g) => g.lines.length),
      done: !!this.#done, again: this.#isSameCharacter(), hasUpdateKey: !!this.#updateKey,
      noChanges: noChanges && (pending ? tf("automation.pending", { count: pending }) : t("noChanges")),
      ...this.#changesContext(ready ?? this.#done),
      differences: this.#done?.differences.map((d) => ({ ...d, label: `${t(`values.${d.label}`)}${d.detail ? ` (${nameOf(d.detail)})` : ""}` })) ?? [],
    };
  }

  #pushContext(): Record<string, unknown> {
    const { lines } = this.#pushState();
    const label = (l: PushLine) => {
      if (l.what === "slot") return tf("push.what.slot", { level: l.name ?? "" });
      if (l.what.startsWith("condition.")) return `${t("push.what.condition")}: ${t(`push.conditions.${l.what.slice(10)}`)}`;
      return l.name ? `${t(`push.what.${l.what}`)}: ${l.name}` : t(`push.what.${l.what}`);
    };
    return {
      push: {
        needLink: !this.#link, needImport: !!this.#link && !this.#isSameCharacter(), hasKey: !!this.#updateKey,
        sections: PUSH_SECTIONS.map((id) => ({ id, label: t(`push.sections.${id}`), checked: this.#pushSections.has(id) })),
        groups: PUSH_SECTIONS.filter((s) => this.#pushSections.has(s)).map((s) => ({
          label: t(`push.sections.${s}`),
          lines: lines.filter((l) => l.section === s).map((l, i) => ({
            pick: l.id, web: l.web, index: `${s}-${i}`, label: label(l), checked: this.#picked(l),
            from: [l.from, ...(l.fromTags ?? []).map((k) => t(`push.tags.${k}`))].join(", "), to: [l.to, ...(l.toTags ?? []).map((k) => t(`push.tags.${k}`))].join(", "),
          })),
        })).filter((g) => g.lines.length),
        empty: !lines.length, web: lines.some((l) => l.web),
        canPush: !!this.#link && !!this.#updateKey && lines.some(this.#picked) && !this.#busy,
      },
    };
  }

  /** Lo que cambia en una ficha ya importada, agrupado. Nada si todo es nuevo. */
  #changesContext(from: { changes: Change[]; keepDamage: number | null } | null): Record<string, unknown> {
    const changes = from?.changes ?? [];
    if (!changes.some((c) => c.kind !== "create") && !from?.keepDamage) return { changes: [], changeSummary: null, keepDamage: null };
    const count = (kind: ChangeKind) => changes.filter((c) => c.kind === kind).length;
    return {
      changeSummary: tf("changes.summary", { create: count("create"), update: count("update"), remove: count("remove"), keep: count("keepEdited") + count("keepMissing") + count("skipDeleted") }),
      changes: CHANGE_KINDS.map((kind) => ({ label: t(`changes.${kind}`), names: changes.filter((c) => c.kind === kind).map((c) => c.name).join(", ") }))
        .filter((g) => g.names),
      keepDamage: from?.keepDamage ? tf("changes.keepDamage", { damage: from.keepDamage }) : null,
    };
  }

  override async _onRender(): Promise<void> {
    const on = (selector: string, handler: (input: HTMLInputElement) => void) => {
      for (const input of this.element.querySelectorAll<HTMLInputElement>(selector)) input.addEventListener("change", () => handler(input));
    };
    on('input[name="link"]', (input) => {
      this.#linkText = input.value;
      void this.#run(() => this.#readLink());
    });
    on('input[name="file"]', (input) => {
      const file = input.files?.[0];
      if (file) void this.#run(() => this.#readFile(file));
    });
    on("input[data-section]", (input) => {
      this.#sections[input.checked ? "add" : "delete"](input.dataset.section as Section);
      this.#done = null;
      void this.render();
    });
    on("input[data-option]", (input) => {
      this.#options = { ...this.#options, [input.dataset.option as keyof Options]: input.checked };
      this.#done = null;
      void saveSetting("options", this.#options).then(() => this.render());
    });
    on("input[data-source]", (input) => {
      this.#changeSources(this.#sources.map((s) => (s.id === input.dataset.source ? { ...s, enabled: input.checked } : s)));
    });
    on("input[data-push-section]", (input) => {
      this.#pushSections[input.checked ? "add" : "delete"](input.dataset.pushSection as PushSection);
      void this.render();
    });
    on("input[data-pick]", (input) => {
      this.#pushPicks.set(String(input.dataset.pick), input.checked);
      void this.render();
    });
    if (this.#autoRead) {
      this.#autoRead = false;
      void this.#run(() => this.#readLink());
    }
  }

  override _onClose(): void {
    this.#setPortrait(null);
    Importer.#open.delete(this.#actor.id);
  }

  #changeSources(sources: Source[]): void {
    this.#sources = sources;
    this.#done = null;
    void this.#run(async () => {
      await saveSetting("sources", { ...setting<Record<string, Source[]>>("sources"), [game.world.id]: sources });
      await this.#match();
    });
  }

  // ---------- acciones ----------

  static #onTab(this: Importer, _e: Event, target: HTMLElement): void {
    this.#tab = target.dataset.tab as Tab;
    void this.render();
  }
  static #onSubtab(this: Importer, _e: Event, target: HTMLElement): void {
    this.#subtab = target.dataset.tab as Subtab;
    void this.render();
  }
  static #onRead(this: Importer): void {
    this.#linkText = this.element.querySelector<HTMLInputElement>('input[name="link"]')?.value ?? "";
    void this.#run(() => this.#readLink());
  }
  static #onImport(this: Importer): void {
    void this.#run(() => this.#import());
  }
  static #onMove(this: Importer, _e: Event, target: HTMLElement): void {
    const from = this.#sources.findIndex((s) => s.id === target.dataset.source);
    const to = from + Number(target.dataset.by);
    if (from < 0 || to < 0 || to >= this.#sources.length) return;
    const sources = [...this.#sources];
    [sources[from], sources[to]] = [sources[to], sources[from]];
    this.#changeSources(sources);
  }
  static #onForget(this: Importer): void {
    // La clave de actualización tiene su propio botón
    remember(game.world.id, this.#actor.id, this.#updateKey ? { updateKey: this.#updateKey } : {});
    this.#linkText = "";
    this.#reset();
    this.#message = { kind: "info", text: t("forgotten") };
    void this.render();
  }
  static #onPush(this: Importer): void {
    void this.#run(() => this.#push());
  }
  static #onSaveUpdateKey(this: Importer): void {
    const value = this.element.querySelector<HTMLInputElement>('input[name="updateKey"]')?.value.trim() ?? "";
    if (!/^[A-Za-z0-9_-]{43}$/.test(value)) {
      this.#fail(t("push.badKeyFormat"));
      void this.render();
      return;
    }
    this.#updateKey = value;
    this.#remember();
    this.#message = { kind: "success", text: t("push.keySaved") };
    void this.render();
  }
  static #onForgetUpdateKey(this: Importer): void {
    this.#updateKey = "";
    remember(game.world.id, this.#actor.id, { ...recall(game.world.id, this.#actor.id), updateKey: undefined });
    this.#message = { kind: "info", text: t("push.keyForgotten") };
    void this.render();
  }
  static #onToggleReport(this: Importer): void {
    this.#showReport = !this.#showReport;
    void this.render();
  }
  static #onDownloadReport(this: Importer): void {
    const { report, differences } = this.#done ?? { report: [], differences: [] };
    const url = URL.createObjectURL(new Blob([JSON.stringify({ report, differences }, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `roll2go-${this.#actor.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
