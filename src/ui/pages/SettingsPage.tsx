import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { formatYuanFromCents, yuanToCents } from "../../domain/money";
import type { LedgerMeta, YearMonth } from "../../domain/types";
import { SideLayout } from "../components/SideLayout";
import { SiteFooter } from "../components/SiteFooter";

export type SettingsPageProps = {
  onBack: () => void;
  onOpenEntries?: () => void;
  onCreateLedger?: () => void;
  onPickLedgerFile?: () => void;
  reloadNonce?: number;
  onLedgerMutated?: () => void;
};

function parseYuan(raw: string): number | null {
  const cleaned = raw.replace(/,/g, "").trim();
  if (cleaned === "") return null;
  const yuan = Number(cleaned);
  if (!Number.isFinite(yuan)) return null;
  return yuanToCents(yuan);
}

export function SettingsPage({
  onBack,
  onOpenEntries,
  onCreateLedger,
  onPickLedgerFile,
  reloadNonce,
  onLedgerMutated
}: SettingsPageProps) {
  const [dbPath, setDbPath] = useState("");
  const [cashCents, setCashCents] = useState<number | null>(null);
  const [debtCents, setDebtCents] = useState<number | null>(null);
  const [startMonthSaved, setStartMonthSaved] = useState<YearMonth | null>(null);
  const [cashYuan, setCashYuan] = useState("");
  const [debtYuan, setDebtYuan] = useState("");
  const [startMonth, setStartMonth] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const skipBlurRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [meta, path]: [LedgerMeta, string] = await Promise.all([
          window.ledgerApi.getMeta(),
          window.ledgerApi.dbPath()
        ]);
        if (cancelled) return;
        setCashCents(meta.openingCashCents);
        setDebtCents(meta.openingDebtCents);
        setStartMonthSaved(meta.startMonth);
        setCashYuan(formatYuanFromCents(meta.openingCashCents));
        setDebtYuan(formatYuanFromCents(meta.openingDebtCents));
        setStartMonth(meta.startMonth);
        setDbPath(path);
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [reloadNonce]);

  function restoreFields() {
    if (cashCents != null) setCashYuan(formatYuanFromCents(cashCents));
    if (debtCents != null) setDebtYuan(formatYuanFromCents(debtCents));
    if (startMonthSaved != null) setStartMonth(startMonthSaved);
  }

  async function saveFields() {
    const cash = parseYuan(cashYuan);
    const debt = parseYuan(debtYuan);
    if (cash == null) {
      setError("当前现金须为数字");
      return;
    }
    if (debt == null || debt < 0) {
      setError("当前负债须为非负数字");
      return;
    }
    if (!/^\d{4}-\d{2}$/.test(startMonth)) {
      setError("起始月格式应为 YYYY-MM");
      return;
    }
    if (
      cashCents != null &&
      debtCents != null &&
      startMonthSaved != null &&
      cash === cashCents &&
      debt === debtCents &&
      startMonth === startMonthSaved
    ) {
      setCashYuan(formatYuanFromCents(cash));
      setDebtYuan(formatYuanFromCents(debt));
      setError(null);
      return;
    }
    try {
      await window.ledgerApi.saveSetupFields({
        startMonth: startMonth as YearMonth,
        openingCashCents: cash,
        openingDebtCents: debt
      });
      const meta = await window.ledgerApi.getMeta();
      setCashCents(meta.openingCashCents);
      setDebtCents(meta.openingDebtCents);
      setStartMonthSaved(meta.startMonth);
      setCashYuan(formatYuanFromCents(meta.openingCashCents));
      setDebtYuan(formatYuanFromCents(meta.openingDebtCents));
      setStartMonth(meta.startMonth);
      setError(null);
      onLedgerMutated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  function fieldKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      skipBlurRef.current = true;
      restoreFields();
      setError(null);
      e.currentTarget.blur();
    } else if (e.key === "Enter") {
      e.preventDefault();
      e.currentTarget.blur();
    }
  }

  function fieldBlur() {
    if (skipBlurRef.current) {
      skipBlurRef.current = false;
      return;
    }
    void saveFields();
  }

  async function runExport(
    action: () => Promise<{ ok: boolean; cancelled?: boolean; dir?: string }>
  ) {
    try {
      const result = await action();
      if (result.cancelled) return;
      if (!result.ok) {
        setError("导出失败");
        return;
      }
      setError(null);
      setNotice(result.dir ? `已导出到 ${result.dir}` : "已导出");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <div className="settings-page">
      <header className="settings-page__top">
        <div className="settings-page__brand-row">
          <h1 className="settings-page__brand">设置</h1>
          <button type="button" className="nav-link" onClick={onBack}>
            台账
          </button>
          {onOpenEntries ? (
            <button type="button" className="nav-link" onClick={onOpenEntries}>
              条目
            </button>
          ) : null}
        </div>
      </header>

      {error ? <p className="settings-page__error">{error}</p> : null}
      {notice ? <p className="settings-page__notice">{notice}</p> : null}

      <SideLayout className="settings-page__layout">
        <form
          className="settings-page__form"
          onSubmit={(e) => {
            e.preventDefault();
            const field = e.currentTarget.querySelector("input");
            if (field instanceof HTMLInputElement && document.activeElement === field) {
              field.blur();
            }
          }}
        >
          <h2 className="settings-page__heading">初始设置</h2>
          <label>
            当前现金
            <input
              value={cashYuan}
              onChange={(e) => setCashYuan(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              onBlur={fieldBlur}
              onKeyDown={fieldKeyDown}
              inputMode="decimal"
            />
          </label>
          <label>
            当前负债
            <input
              value={debtYuan}
              onChange={(e) => setDebtYuan(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              onBlur={fieldBlur}
              onKeyDown={fieldKeyDown}
              inputMode="decimal"
            />
          </label>
          <label>
            起始月
            <input
              value={startMonth}
              onChange={(e) => setStartMonth(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              onBlur={fieldBlur}
              onKeyDown={fieldKeyDown}
              placeholder="YYYY-MM"
            />
          </label>
        </form>

        <section className="settings-page__panel">
          <h2 className="settings-page__heading">数据文件</h2>
          <p className="settings-page__path">{dbPath}</p>
          <div className="settings-page__file-pad" role="group" aria-label="账本文件操作">
            <div className="settings-page__file-block">
              <p className="settings-page__file-kicker">打开</p>
              <div className="settings-page__file-grid">
                <button
                  type="button"
                  className="settings-page__file-btn settings-page__file-btn--solid"
                  disabled={!onCreateLedger}
                  onClick={() => onCreateLedger?.()}
                >
                  新建账本
                </button>
                <button
                  type="button"
                  className="settings-page__file-btn settings-page__file-btn--solid"
                  disabled={!onPickLedgerFile}
                  onClick={() => onPickLedgerFile?.()}
                >
                  选择账本文件
                </button>
              </div>
            </div>
            <div className="settings-page__file-block">
              <p className="settings-page__file-kicker">备份</p>
              <div className="settings-page__file-grid">
                <button
                  type="button"
                  className="settings-page__file-btn settings-page__file-btn--ghost"
                  onClick={() => void runExport(() => window.ledgerApi.exportLedgerFile())}
                >
                  导出账本文件
                </button>
                <button
                  type="button"
                  className="settings-page__file-btn settings-page__file-btn--ghost"
                  onClick={() => void runExport(() => window.ledgerApi.exportCsvToDir())}
                >
                  导出 CSV 文件
                </button>
              </div>
            </div>
          </div>
        </section>
      </SideLayout>

      <SiteFooter />
    </div>
  );
}
