import type { ManualLineInput } from "../domain/commands";
import { bundleExportCsv } from "../domain/exportCsv";
import type { MonthSnapshot } from "../domain/formulas";
import type {
  CreditDirection,
  CreditMarker,
  LedgerMeta,
  LineItem,
  RecurringRule,
  RuleDeleteMonth
} from "../domain/types";
import {
  clearFileHandle,
  ensureReadWritePermission
} from "../fileStore/handleIdb";
import {
  pickOpenLedgerFile,
  pickSaveLedgerFile,
  readDocument,
  tryRestoreHandle,
  writeDocument
} from "../fileStore/io";
import {
  bodyFromDoc,
  emptyUndo,
  FILE_EXTENSION,
  serializeDocument
} from "../fileStore/types";
import { WebService } from "./webService";

/** Where boot / resume should send the UI. */
export type BootDestination =
  | { page: "picker"; resumeFileName?: string }
  | { page: "setup" }
  | { page: "board" };

export type LedgerApi = {
  needsSetup: () => Promise<boolean>;
  getMeta: () => Promise<LedgerMeta>;
  getOverview: (
    fromMonth: string,
    monthCount: number
  ) => Promise<{ meta: LedgerMeta; months: MonthSnapshot[] }>;
  confirmItem: (id: string, actualCents: number) => Promise<void>;
  unconfirmItem: (id: string) => Promise<void>;
  updateExpectedDate: (id: string, expectedDate: string | null) => Promise<void>;
  updatePlannedAmount: (id: string, amountCents: number) => Promise<void>;
  updateItemName: (id: string, name: string) => Promise<void>;
  addManualLine: (input: Omit<ManualLineInput, "id">) => Promise<void>;
  createCredit: (input: {
    creditor: string;
    occurDate: string;
    principalCents: number;
    direction?: CreditDirection;
  }) => Promise<void>;
  addRepayment: (input: {
    creditId: string;
    expectedDate: string;
    amountCents: number;
  }) => Promise<void>;
  deleteCredit: (creditId: string) => Promise<void>;
  listCredits: () => Promise<CreditMarker[]>;
  listItems: () => Promise<LineItem[]>;
  saveLine: (item: LineItem) => Promise<void>;
  deleteLine: (id: string) => Promise<void>;
  saveCredit: (marker: CreditMarker) => Promise<void>;
  updateSpreadDaily: (id: string, spreadDaily: boolean | null) => Promise<void>;
  listRules: () => Promise<RecurringRule[]>;
  listRuleDeleteMonths: (ruleId: string) => Promise<RuleDeleteMonth[]>;
  saveRule: (rule: RecurringRule) => Promise<void>;
  deleteRule: (ruleId: string, keepMonths: string[]) => Promise<void>;
  setup: (meta: LedgerMeta) => Promise<void>;
  saveOpeningCash: (cents: number) => Promise<void>;
  saveSetupFields: (input: {
    startMonth: string;
    openingCashCents: number;
    openingDebtCents: number;
  }) => Promise<void>;
  exportCsv: () => Promise<{
    overview: string;
    items: string;
    rules: string;
  }>;
  exportCsvToDir: () => Promise<{
    ok: boolean;
    cancelled?: boolean;
    dir?: string;
  }>;
  exportLedgerFile: () => Promise<{
    ok: boolean;
    cancelled?: boolean;
  }>;
  saveUndoLimit: (limit: number) => Promise<void>;
  undo: () => Promise<boolean>;
  redo: () => Promise<boolean>;
  dbPath: () => Promise<string>;
  onFocusMonth: (listener: (month: string) => void) => () => void;
};

const DEBOUNCE_MS = 500;

export class LedgerSession {
  readonly service = new WebService();
  private handle: FileSystemFileHandle | null = null;
  /** Stored handle waiting for a user click to re-request permission. */
  private resumeHandle: FileSystemFileHandle | null = null;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private dirty = false;
  private saveErrorListener: ((message: string) => void) | null = null;

  constructor() {
    this.service.setPersistHandler(() => this.scheduleSave());
    window.addEventListener("beforeunload", () => {
      void this.flushSave();
    });
  }

  onSaveError(fn: (message: string) => void): void {
    this.saveErrorListener = fn;
  }

  private scheduleSave(): void {
    this.dirty = true;
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      void this.flushSave();
    }, DEBOUNCE_MS);
  }

  async flushSave(): Promise<void> {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    if (!this.dirty || !this.handle) return;
    const dump = this.service.dumpForPersist();
    try {
      if (!dump) {
        await writeDocument(this.handle, null, emptyUndo());
      } else {
        const { meta, ...rest } = dump.body;
        const cleanMeta = { ...meta };
        delete cleanMeta.undoLimit;
        await writeDocument(
          this.handle,
          { meta: cleanMeta, ...rest },
          dump.undo
        );
      }
      this.dirty = false;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.saveErrorListener?.(`未保存：${msg}`);
    }
  }

  private async bindHandle(handle: FileSystemFileHandle): Promise<void> {
    this.handle = handle;
    this.service.setFileLabel(handle.name);
  }

  private applyDoc(
    doc: Awaited<ReturnType<typeof readDocument>>
  ): "setup" | "board" {
    const body = bodyFromDoc(doc);
    if (!body) {
      this.service.startEmpty();
      return "setup";
    }
    this.service.hydrate(body, doc.undo);
    return this.service.needsSetup() ? "setup" : "board";
  }

  private async openWithHandle(
    handle: FileSystemFileHandle
  ): Promise<"setup" | "board"> {
    const doc = await readDocument(handle);
    await this.bindHandle(handle);
    this.dirty = false;
    this.resumeHandle = null;
    return this.applyDoc(doc);
  }

  async tryRestore(): Promise<BootDestination> {
    const result = await tryRestoreHandle();
    if (result.status === "none") return { page: "picker" };
    if (result.status === "needs-gesture") {
      this.resumeHandle = result.handle;
      return { page: "picker", resumeFileName: result.fileName };
    }
    try {
      const page = await this.openWithHandle(result.handle);
      return { page };
    } catch {
      return { page: "picker" };
    }
  }

  /** Call from a click on「继续上次账本」so requestPermission has a user gesture. */
  async resumeLastFile(): Promise<BootDestination> {
    const handle = this.resumeHandle;
    if (!handle) return { page: "picker" };
    const ok = await ensureReadWritePermission(handle);
    if (!ok) {
      await clearFileHandle();
      this.resumeHandle = null;
      return { page: "picker" };
    }
    try {
      const page = await this.openWithHandle(handle);
      return { page };
    } catch {
      return { page: "picker", resumeFileName: handle.name };
    }
  }

  async openExisting(): Promise<"setup" | "board"> {
    const handle = await pickOpenLedgerFile();
    this.resumeHandle = null;
    return this.openWithHandle(handle);
  }

  async createNew(): Promise<"setup"> {
    const handle = await pickSaveLedgerFile();
    this.resumeHandle = null;
    await this.bindHandle(handle);
    this.service.startEmpty();
    this.dirty = true;
    await this.flushSave();
    return "setup";
  }

  createApi(): LedgerApi {
    const svc = this.service;
    const self = this;
    return {
      needsSetup: async () => svc.needsSetup(),
      getMeta: async () => svc.getMeta(),
      getOverview: async (from, count) => svc.getOverview(from, count),
      confirmItem: async (id, cents) => svc.confirmItem(id, cents),
      unconfirmItem: async (id) => svc.unconfirmItem(id),
      updateExpectedDate: async (id, d) => svc.updateExpectedDate(id, d),
      updatePlannedAmount: async (id, c) => svc.updatePlannedAmount(id, c),
      updateItemName: async (id, n) => svc.updateItemName(id, n),
      addManualLine: async (input) => svc.addManualLine(input),
      createCredit: async (input) => svc.createCredit(input),
      addRepayment: async (input) => svc.addRepayment(input),
      deleteCredit: async (id) => svc.deleteCredit(id),
      listCredits: async () => svc.listCredits(),
      listItems: async () => svc.listItems(),
      saveLine: async (item) => svc.saveLine(item),
      deleteLine: async (id) => svc.deleteLine(id),
      saveCredit: async (m) => svc.saveCredit(m),
      updateSpreadDaily: async (id, s) => svc.updateSpreadDaily(id, s),
      listRules: async () => svc.listRules(),
      listRuleDeleteMonths: async (id) => svc.listRuleDeleteMonths(id),
      saveRule: async (r) => svc.saveRule(r),
      deleteRule: async (id, keep) => svc.deleteRule(id, keep),
      setup: async (meta) => {
        svc.setup(meta);
        await self.flushSave();
      },
      saveOpeningCash: async (c) => svc.saveOpeningCash(c),
      saveSetupFields: async (input) => svc.saveSetupFields(input),
      exportCsv: async () => svc.exportCsv(),
      exportCsvToDir: async () => {
        const text = bundleExportCsv(svc.exportCsv());
        const blob = new Blob([text], {
          type: "text/csv;charset=utf-8"
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "shouzhi-export.csv";
        a.click();
        URL.revokeObjectURL(url);
        return { ok: true };
      },
      exportLedgerFile: async () => {
        await self.flushSave();
        const dump = svc.dumpForPersist();
        if (!dump) throw new Error("账本尚未完成首次设置");
        const text = serializeDocument(dump.body, dump.undo);
        const blob = new Blob([text], {
          type: "application/json;charset=utf-8"
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        const label = svc.filePathLabel();
        a.download =
          label.endsWith(FILE_EXTENSION) && !label.startsWith("（")
            ? label.split(/[/\\]/).pop() ?? `backup${FILE_EXTENSION}`
            : `backup${FILE_EXTENSION}`;
        a.click();
        URL.revokeObjectURL(url);
        return { ok: true };
      },
      saveUndoLimit: async () => undefined,
      undo: async () => svc.undo(),
      redo: async () => svc.redo(),
      dbPath: async () => svc.filePathLabel(),
      onFocusMonth: () => () => undefined
    };
  }
}

declare global {
  interface Window {
    ledgerApi: LedgerApi;
  }
}
