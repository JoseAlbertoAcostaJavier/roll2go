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

declare const game: {
  packs: { get(id: string): FoundryPack | undefined } & Iterable<FoundryPack>;
};
declare function fromUuid(uuid: string): Promise<FoundryDocument | null>;
