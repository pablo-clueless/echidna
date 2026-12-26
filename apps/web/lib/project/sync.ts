/** Where the local copy stands against the account's, kept in the browser between visits. */
export type SyncMeta = {
  /** The account the local project belongs to. */
  owner: string;
  /** The account's revision the local project was made from, or null before the first save. */
  base: string | null;
  /** Revisions sent without hearing back. The account may hold one of them. */
  sent: string[];
  /** Whether the local project has changes the account may not. */
  dirty: boolean;
};

/** What the account holds. */
export type Remote = { data: unknown; revision: string; savedAt: string };

export type SyncState =
  | { status: "loading" | "saving" | "saved" | "offline" | "signedOut" | "failed" | "unreadable" }
  | { status: "conflict"; savedAt: string };

export type LoadResult =
  { result: "ok"; remote: Remote | null } | { result: "offline" } | { result: "signedOut" };

export type SaveResult =
  | { result: "ok" | "offline" | "signedOut" | "refused" }
  | { result: "conflict"; remote: Remote | null };

export type SyncDeps = {
  owner: string;
  load: () => Promise<LoadResult>;
  save: (
    body: { data: unknown; revision: string; base: string | null },
    leaving: boolean,
  ) => Promise<SaveResult>;
  project: {
    /** The local project as a file to save. */
    read: () => unknown;
    /** Whether there is any work in it. */
    hasWork: () => boolean;
    /** Opens a saved project; false when this version can't read it. */
    open: (data: unknown) => boolean;
    clear: () => void;
    subscribe: (changed: () => void) => () => void;
  };
  readMeta: () => SyncMeta | null;
  writeMeta: (meta: SyncMeta) => void;
  onState: (state: SyncState) => void;
};

/** A save starts this long after the last change… */
export const QUIET_MS = 2_000;
/** …or this long after the first unsaved one, however busy the person is. */
export const LONGEST_MS = 10_000;
export const RETRY_MS = 15_000;
const MAX_SENT = 10;

/**
 * Which copy to use when the studio opens.
 * @param meta - What the browser remembers about its copy.
 * @param remote - What the account holds.
 * @returns `local` to carry on with the browser's copy, `remote` to open the account's, `clear` to start empty because
 * the browser's copy is someone else's, or `ask` when both have work the other lacks.
 */
export const reconcile = (
  owner: string,
  meta: SyncMeta | null,
  remote: Remote | null,
  hasWork: boolean,
): "local" | "remote" | "clear" | "ask" => {
  if (meta && meta.owner !== owner) return remote ? "remote" : "clear";
  if (!remote) return "local";
  if (!meta) return hasWork ? "ask" : "remote";
  if (meta.base === remote.revision || meta.sent.includes(remote.revision)) return "local";
  return meta.dirty ? "ask" : "remote";
};

/**
 * Keeps the open project saved in the signed-in person's account.
 * @returns `flush` saves now and says whether everything is saved, `choose` settles a conflict, and `stop` ends it.
 */
export const startSync = (deps: SyncDeps) => {
  const { owner, project } = deps;
  let meta: SyncMeta = { owner, base: null, sent: [], dirty: false };
  let ready = false;
  let stopped = false;
  let opening = false;
  let edits = 0;
  let conflict: Remote | null = null;
  let firstEdit: number | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let saving: Promise<void> | null = null;

  const remember = (next: Partial<SyncMeta>) => {
    meta = { ...meta, ...next };
    deps.writeMeta(meta);
  };

  const later = (ms: number, run: () => void) => {
    clearTimeout(timer);
    timer = setTimeout(run, ms);
  };

  /** Ends saving for good, leaving the local copy alone. */
  const halt = (state: SyncState) => {
    ready = false;
    clearTimeout(timer);
    deps.onState(state);
  };

  const ask = (remote: Remote) => {
    conflict = remote;
    halt({ status: "conflict", savedAt: remote.savedAt });
  };

  const openRemote = (remote: Remote) => {
    opening = true;
    const opened = project.open(remote.data);
    opening = false;
    // Saving now would replace what this version can't read.
    if (!opened) return halt({ status: "unreadable" });
    remember({ base: remote.revision, sent: [], dirty: false });
    ready = true;
    deps.onState({ status: "saved" });
  };

  const save = async (leaving = false): Promise<void> => {
    clearTimeout(timer);
    firstEdit = null;
    const revision = crypto.randomUUID();
    const at = edits;
    remember({ sent: [...meta.sent, revision].slice(-MAX_SENT) });
    deps.onState({ status: "saving" });
    const answer = await deps.save({ data: project.read(), revision, base: meta.base }, leaving);
    if (stopped) return;
    if (answer.result === "ok") {
      remember({ base: revision, sent: [], dirty: edits !== at });
      deps.onState({ status: meta.dirty ? "saving" : "saved" });
      if (meta.dirty) later(QUIET_MS, push);
    } else if (answer.result === "conflict") {
      const { remote } = answer;
      // An earlier save got through though its answer didn't, or the account's copy was deleted.
      if (!remote || meta.sent.includes(remote.revision)) {
        remember({ base: remote?.revision ?? null, sent: [] });
        later(0, push);
      } else ask(remote);
    } else if (answer.result === "offline") {
      deps.onState({ status: "offline" });
      later(RETRY_MS, push);
    } else {
      halt({ status: answer.result === "signedOut" ? "signedOut" : "failed" });
    }
  };

  /** Saves unless a save is under way, which starts another itself when more has changed. */
  const push = (leaving = false): Promise<void> => {
    if (!ready || stopped || !meta.dirty) return Promise.resolve();
    return (saving ??= save(leaving).finally(() => (saving = null)));
  };

  const open = async () => {
    const answer = await deps.load();
    if (stopped) return;
    if (answer.result === "signedOut") return halt({ status: "signedOut" });
    if (answer.result === "offline") {
      deps.onState({ status: "offline" });
      return later(RETRY_MS, () => void open());
    }
    const { remote } = answer;
    const known = deps.readMeta();
    const choice = reconcile(owner, known, remote, project.hasWork());
    if (choice === "remote" && remote) return openRemote(remote);
    if (choice === "ask" && remote) return ask(remote);
    if (choice === "clear") {
      opening = true;
      project.clear();
      opening = false;
    }
    const mine = known?.owner === owner ? known : null;
    remember({
      base: remote?.revision ?? null,
      sent: [],
      dirty: choice === "local" && (mine && remote ? mine.dirty : project.hasWork()),
    });
    ready = true;
    deps.onState({ status: "saved" });
    void push();
  };

  const unsubscribe = project.subscribe(() => {
    if (opening || stopped) return;
    edits++;
    if (!ready) {
      // Not yet compared with the account's copy: only note that this one, if it is this person's, has moved on.
      const known = deps.readMeta();
      if (known?.owner === owner && !known.dirty) deps.writeMeta({ ...known, dirty: true });
      return;
    }
    if (!meta.dirty) {
      remember({ dirty: true });
      // Straight away: until the save is done, calling it saved would be wrong.
      deps.onState({ status: "saving" });
    }
    if (saving) return;
    firstEdit ??= Date.now();
    later(Math.max(0, Math.min(QUIET_MS, firstEdit + LONGEST_MS - Date.now())), push);
  });

  deps.onState({ status: "loading" });
  void open();

  return {
    flush: async (leaving = false): Promise<boolean> => {
      await saving;
      await push(leaving);
      return ready && !meta.dirty;
    },
    choose: (copy: "device" | "account") => {
      const remote = conflict;
      if (!remote) return;
      conflict = null;
      if (copy === "account") return openRemote(remote);
      remember({ base: remote.revision, sent: [], dirty: true });
      ready = true;
      void push();
    },
    stop: () => {
      void push(true);
      stopped = true;
      clearTimeout(timer);
      unsubscribe();
    },
  };
};
