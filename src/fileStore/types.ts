import type { LedgerMeta, LineItem, RecurringRule, CreditMarker } from "../domain/types";
import type { LedgerSnapshot, UndoLanes } from "../domain/undo";

export const SCHEMA_VERSION = 1;
export const UNDO_CAP = 10;
/** Chromium File System Access: each extension must be ≤16 chars. */
export const FILE_EXTENSION = ".ledger.json";

export type LedgerDocument = {
  schemaVersion: number;
  /** Absent until first-run wizard completes. */
  meta: LedgerMeta | null;
  rules: RecurringRule[];
  items: LineItem[];
  markers: CreditMarker[];
  undo: UndoLanes;
};

export type LedgerBody = {
  meta: LedgerMeta;
  rules: RecurringRule[];
  items: LineItem[];
  markers: CreditMarker[];
};

export function emptyUndo(): UndoLanes {
  return { past: [], future: [] };
}

function stripMetaNotify(raw: Record<string, unknown>): LedgerMeta {
  const { notifyEnabled: _drop, ...rest } = raw;
  return rest as LedgerMeta;
}

function parseSnapshot(raw: unknown): LedgerSnapshot {
  if (raw == null || typeof raw !== "object") {
    throw new Error("回撤快照格式无效");
  }
  const s = raw as Record<string, unknown>;
  const metaRaw = s.meta;
  if (metaRaw == null || typeof metaRaw !== "object") {
    throw new Error("回撤快照缺少 meta");
  }
  return {
    meta: stripMetaNotify(metaRaw as Record<string, unknown>),
    items: Array.isArray(s.items) ? (s.items as LineItem[]) : [],
    rules: Array.isArray(s.rules) ? (s.rules as RecurringRule[]) : [],
    markers: Array.isArray(s.markers) ? (s.markers as CreditMarker[]) : []
  };
}

export function bodyFromDoc(doc: LedgerDocument): LedgerBody | null {
  if (!doc.meta) return null;
  return {
    meta: doc.meta,
    rules: doc.rules,
    items: doc.items,
    markers: doc.markers
  };
}

export function snapshotFromBody(body: LedgerBody): LedgerSnapshot {
  return {
    meta: body.meta,
    items: body.items,
    rules: body.rules,
    markers: body.markers
  };
}

export function parseLedgerDocument(raw: unknown): LedgerDocument {
  if (raw == null || typeof raw !== "object") {
    throw new Error("账本文件格式无效");
  }
  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion !== SCHEMA_VERSION) {
    throw new Error(`不支持的 schemaVersion（需要 ${SCHEMA_VERSION}）`);
  }
  const meta =
    obj.meta != null && typeof obj.meta === "object"
      ? stripMetaNotify(obj.meta as Record<string, unknown>)
      : null;
  const undoRaw = obj.undo;
  let undo: UndoLanes = emptyUndo();
  if (undoRaw != null && typeof undoRaw === "object") {
    const u = undoRaw as { past?: unknown; future?: unknown };
    undo = {
      past: Array.isArray(u.past)
        ? u.past.map((row) => parseSnapshot(row))
        : [],
      future: Array.isArray(u.future)
        ? u.future.map((row) => parseSnapshot(row))
        : []
    };
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    meta,
    rules: Array.isArray(obj.rules) ? (obj.rules as RecurringRule[]) : [],
    items: Array.isArray(obj.items) ? (obj.items as LineItem[]) : [],
    markers: Array.isArray(obj.markers) ? (obj.markers as CreditMarker[]) : [],
    undo
  };
}

export function serializeDocument(
  body: LedgerBody | null,
  undo: UndoLanes
): string {
  const doc: LedgerDocument = {
    schemaVersion: SCHEMA_VERSION,
    meta: body?.meta ?? null,
    rules: body?.rules ?? [],
    items: body?.items ?? [],
    markers: body?.markers ?? [],
    undo
  };
  return JSON.stringify(doc, null, 2);
}