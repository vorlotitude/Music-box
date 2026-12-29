import { v4 as uuid } from "uuid";
import type { MusicBox, Rule } from "@core/rules/Rule";

/**
 * Portable Music Box export/import.
 *
 * The box carries rule references; the authoritative, runtime rules live in the
 * flat `rules` store. Export merges the box's references with the flat store so
 * the file is self-contained. Import validates structure, strips prototype-
 * pollution keys, and re-creates every id so an imported box (and its rules)
 * never collide with existing records.
 */

export const BOX_FORMAT = "game-music-box";
export const BOX_VERSION = 1;
const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
const MAX_RULES = 500;

export interface BoxExport {
  format: string;
  version: number;
  box: MusicBox;
  rules: Rule[];
}

function stripUnsafeKeys<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUnsafeKeys(item)) as unknown as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
      out[k] = stripUnsafeKeys(v);
    }
    return out as T;
  }
  return value;
}

export function buildBoxExport(box: MusicBox, storeRules: Rule[]): BoxExport {
  const byId = new Map(storeRules.map((r) => [r.id, r]));
  const rules = (box.rules ?? [])
    .map((id) => byId.get(id))
    .filter((r): r is Rule => !!r);
  return { format: BOX_FORMAT, version: BOX_VERSION, box, rules };
}

/** Parse + validate + re-id an exported box. Returns null when the file is not a valid Music Box export. */
export function deserializeBoxExport(json: string): { box: MusicBox; rules: Rule[] } | null {
  if (typeof json !== "string" || json.length > MAX_IMPORT_BYTES) return null;
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const d = stripUnsafeKeys(data as Partial<BoxExport>);
  if (d?.format !== BOX_FORMAT || d.version !== BOX_VERSION) return null;
  if (!d.box || typeof d.box !== "object" || Array.isArray(d.box) || !Array.isArray(d.rules)) {
    return null;
  }
  if (d.rules.length > MAX_RULES) return null;

  const now = Date.now();
  const newRules: Rule[] = d.rules
    .filter((r): r is Rule => !!r && typeof r === "object" && !Array.isArray(r))
    .map((r) => ({
      ...r,
      id: uuid(),
      createdAt: now,
      updatedAt: now,
    }));

  const rawName = typeof d.box.name === "string" && d.box.name.trim() ? d.box.name.trim().slice(0, 120) : "Music Box";
  const box: MusicBox = {
    ...d.box,
    id: uuid(),
    name: `${rawName} (imported)`,
    createdAt: now,
    updatedAt: now,
    rules: newRules.map((r) => r.id),
  };
  return { box, rules: newRules };
}
