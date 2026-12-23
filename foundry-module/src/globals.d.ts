// Lo que el módulo usa de FoundryVTT 14, y nada más. Los documentos se leen como datos.
type FoundryIndexEntry = { uuid: string; name: string; type: string; system?: Record<string, unknown> };
type FoundryPack = {
  collection: string;
  documentName: string;
  visible: boolean;
  metadata: { label: string; packageName: string; system?: string };
  getIndex(options: { fields: string[] }): Promise<Iterable<FoundryIndexEntry>>;
};
type FoundryDocument = { toObject(): Record<string, unknown> };
type FoundryItem = FoundryDocument & {
  id: string; name: string; type: string; flags: Record<string, unknown>; system: Record<string, unknown>;
  actor: FoundryActor | null;
  /** Cambia el documento solo en memoria, sin guardar. */
  updateSource(changes: Record<string, unknown>): unknown;
};
type FoundryActor = FoundryDocument & {
  id: string; name: string; type: string; isOwner: boolean; img: string | null; system: Record<string, unknown>;
  flags: Record<string, unknown>;
  /** Estados activos (ids de CONFIG.statusEffects). */
  statuses: Set<string>;
  items: Iterable<FoundryItem> & { get(id: string): FoundryItem | undefined };
  update(data: Record<string, unknown>, options?: Record<string, unknown>): Promise<unknown>;
  createEmbeddedDocuments(type: "Item", data: unknown[], options?: Record<string, unknown>): Promise<FoundryItem[]>;
  updateEmbeddedDocuments(type: "Item", data: unknown[], options?: Record<string, unknown>): Promise<unknown[]>;
  deleteEmbeddedDocuments(type: "Item", ids: string[]): Promise<unknown>;
};
type FoundryNotice = (message: string) => void;

declare const game: {
  packs: { get(id: string): FoundryPack | undefined } & Iterable<FoundryPack>;
  i18n: { localize(key: string): string; format(key: string, data: Record<string, string | number>): string };
  settings: {
    register(module: string, key: string, data: Record<string, unknown>): void;
    get(module: string, key: string): unknown;
    set(module: string, key: string, value: unknown): Promise<unknown>;
  };
  modules: { get(id: string): { active: boolean } | undefined };
  user: { id: string; role: number; can(permission: string): boolean };
  world: { id: string };
  system: { id: string; version: string };
};
declare const ui: { notifications: { info: FoundryNotice; warn: FoundryNotice; error: FoundryNotice } };
declare const Hooks: {
  on(name: string, callback: (...args: never[]) => void): void;
  once(name: string, callback: (...args: never[]) => void): void;
};
declare function fromUuid(uuid: string): Promise<FoundryDocument | null>;
declare function fromUuidSync(uuid: string, options: { strict: boolean }): unknown;

declare class FoundryApplicationV2 {
  constructor(options?: Record<string, unknown>);
  static DEFAULT_OPTIONS: Record<string, unknown>;
  static PARTS: Record<string, unknown>;
  readonly element: HTMLElement;
  readonly rendered: boolean;
  get id(): string;
  get title(): string;
  render(options?: boolean | Record<string, unknown>): Promise<unknown>;
  bringToFront(): void;
  close(options?: Record<string, unknown>): Promise<unknown>;
  _prepareContext(options: unknown): Promise<Record<string, unknown>>;
  _onRender(context: unknown, options: unknown): Promise<void>;
  _onClose(options: unknown): void;
}
declare const foundry: {
  utils: { randomID(): string; cleanHTML(html: string): string };
  applications: {
    api: {
      ApplicationV2: typeof FoundryApplicationV2;
      HandlebarsApplicationMixin(base: typeof FoundryApplicationV2): typeof FoundryApplicationV2;
      DialogV2: { confirm(options: Record<string, unknown>): Promise<boolean | null> };
    };
    apps: { FilePicker: { implementation: {
      upload(source: string, path: string, file: File, body: Record<string, unknown>, options: { notify: boolean }): Promise<{ path?: string } | false>;
      createDirectory(source: string, target: string, options?: Record<string, unknown>): Promise<unknown>;
    } } };
  };
};
