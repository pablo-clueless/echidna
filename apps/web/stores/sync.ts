import { partsById } from "@echidna/library";
import { create } from "zustand";

import {
  type LoadResult,
  type Remote,
  type SaveResult,
  startSync,
  type SyncMeta,
  type SyncState,
} from "@/lib/project/sync";
import { parseProjectFile, projectFile } from "@/lib/export/projectFile";
import { PROJECT_STORAGE_KEY, useProjectStore } from "./project";
import { releaseMomentary } from "@/lib/project/model";
import { useStudioStore } from "./studio";

const SYNC_STORAGE_KEY = "echidna-sync";
const URL = "/api/v1/project";
/** Browsers refuse a bigger request from a page that is closing. */
const MAX_LEAVING = 60_000;

/** How saving to the account is going, or null when nobody is signed in. */
export const useSyncStore = create<{ state: SyncState | null }>()(() => ({ state: null }));

let running: ReturnType<typeof startSync> | null = null;

const readMeta = (): SyncMeta | null => {
  try {
    return JSON.parse(localStorage.getItem(SYNC_STORAGE_KEY) ?? "null") as SyncMeta | null;
  } catch {
    return null;
  }
};

const writeMeta = (meta: SyncMeta) => {
  try {
    localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Storage is full or off: the account still has the work.
  }
};

const load = async (): Promise<LoadResult> => {
  try {
    const response = await fetch(URL, { cache: "no-store" });
    if (response.status === 401) return { result: "signedOut" };
    if (!response.ok) return { result: "offline" };
    return { result: "ok", remote: (await response.json()) as Remote | null };
  } catch {
    return { result: "offline" };
  }
};

const save = async (body: object, leaving: boolean): Promise<SaveResult> => {
  try {
    const text = JSON.stringify(body);
    const response = await fetch(URL, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: text,
      keepalive: leaving && text.length < MAX_LEAVING,
    });
    if (response.ok) return { result: "ok" };
    if (response.status === 409)
      return { result: "conflict", remote: (await response.json()) as Remote | null };
    if (response.status === 401) return { result: "signedOut" };
    return { result: response.status < 500 ? "refused" : "offline" };
  } catch {
    return { result: "offline" };
  }
};

/**
 * Keeps the open project saved in an account until told to stop.
 * @param owner - The account's ID.
 * @returns Stops it.
 */
export const syncProject = (owner: string): (() => void) => {
  const sync = startSync({
    owner,
    load,
    save,
    readMeta,
    writeMeta,
    onState: (state) => useSyncStore.setState({ state }),
    project: {
      read: () => {
        const store = useProjectStore.getState();
        // As the browser's own copy is written, with push buttons let go.
        return projectFile({
          ...store,
          components: releaseMomentary(store.components, partsById),
        });
      },
      hasWork: () => useProjectStore.getState().components.length > 0,
      open: (data) => {
        // Device builds made before they were switched off still open, as they do from the browser's own copy.
        const parsed = parseProjectFile(JSON.stringify(data), partsById, true);
        if (!parsed.ok) return false;
        useStudioStore.getState().select(null);
        useProjectStore.getState().loadProject(parsed.project);
        return true;
      },
      clear: () => {
        useStudioStore.getState().select(null);
        useProjectStore.getState().clear();
      },
      subscribe: (changed) => useProjectStore.subscribe(changed),
    },
  });
  running = sync;
  const leave = () => {
    if (document.visibilityState === "hidden") void sync.flush(true);
  };
  const online = () => void sync.flush();
  document.addEventListener("visibilitychange", leave);
  window.addEventListener("online", online);
  return () => {
    document.removeEventListener("visibilitychange", leave);
    window.removeEventListener("online", online);
    sync.stop();
    if (running === sync) running = null;
    useSyncStore.setState({ state: null });
  };
};

/** Settles a conflict by keeping this device's copy or the account's. */
export const chooseCopy = (copy: "device" | "account"): void => running?.choose(copy);

/** Saves what isn't yet, before signing out. */
export const finishSaving = async (): Promise<void> => {
  await running?.flush();
};

/** Takes a signed-out person's project off this device, unless it holds work their account doesn't. */
export const forgetProject = (): void => {
  const meta = readMeta();
  if (!meta || meta.dirty) return;
  localStorage.removeItem(PROJECT_STORAGE_KEY);
  localStorage.removeItem(SYNC_STORAGE_KEY);
};
