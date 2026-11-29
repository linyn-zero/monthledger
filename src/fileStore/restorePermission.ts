/** Permission snapshot used when deciding how to reopen a stored file handle. */
export type HandlePermissionState = "granted" | "prompt" | "denied" | "unknown";

/**
 * What to do after loading a FileSystemFileHandle from IndexedDB.
 * - ready: open now (permission already usable, or no permission API)
 * - needs-gesture: keep handle; call requestPermission only from a user click
 * - forget: drop the stored handle (explicitly denied)
 */
export type HandleRestoreAction = "ready" | "needs-gesture" | "forget";

export function decideHandleRestoreAction(
  state: HandlePermissionState
): HandleRestoreAction {
  if (state === "granted" || state === "unknown") return "ready";
  if (state === "prompt") return "needs-gesture";
  return "forget";
}
