import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  LONGEST_MS,
  QUIET_MS,
  reconcile,
  type Remote,
  RETRY_MS,
  type SaveResult,
  startSync,
  type SyncMeta,
  type SyncState,
} from "./sync";

const remoteOf = (revision: string, data: unknown = "theirs"): Remote => ({
  data,
  revision,
  savedAt: "2026-01-01T00:00:00Z",
});
const metaOf = (over: Partial<SyncMeta> = {}): SyncMeta => ({
  owner: "me",
  base: "r1",
  sent: [],
  dirty: false,
  ...over,
});

describe("choosing a copy", () => {
  it.each([
    ["the browser's, when the account has none", metaOf(), null, true, "local"],
    ["the browser's work from before accounts", null, null, true, "local"],
    ["the account's, on a new device", null, remoteOf("r1"), false, "remote"],
    ["neither, on a device with work of its own", null, remoteOf("r1"), true, "ask"],
    [
      "the browser's, made from the same one",
      metaOf({ dirty: true }),
      remoteOf("r1"),
      true,
      "local",
    ],
    [
      "the browser's, when its save got through unheard",
      metaOf({ sent: ["r2"], dirty: true }),
      remoteOf("r2"),
      true,
      "local",
    ],
    ["the account's, when another device moved on", metaOf(), remoteOf("r9"), true, "remote"],
    ["neither, when both moved on", metaOf({ dirty: true }), remoteOf("r9"), true, "ask"],
    ["nothing of someone else's", metaOf({ owner: "you" }), null, true, "clear"],
    [
      "the account's over someone else's",
      metaOf({ owner: "you", dirty: true }),
      remoteOf("r1"),
      true,
      "remote",
    ],
  ] as const)("uses %s", (_, meta, remote, hasWork, expected) => {
    expect(reconcile("me", meta as SyncMeta | null, remote, hasWork)).toBe(expected);
  });
});

describe("saving", () => {
  let account: Remote | null;
  let local: string;
  let meta: SyncMeta | null;
  let states: SyncState[];
  let fail: SaveResult | null;
  let loseAnswer: boolean;
  let saves: number;
  let changed: () => void;
  let running: ReturnType<typeof startSync>[];

  const start = () => {
    const sync = startSync({
      owner: "me",
      load: () => Promise.resolve({ result: "ok", remote: account }),
      save: ({ data, revision, base }) => {
        saves++;
        if (fail) return Promise.resolve(fail);
        if ((account?.revision ?? null) !== base)
          return Promise.resolve({ result: "conflict", remote: account });
        account = remoteOf(revision, data);
        return Promise.resolve({ result: loseAnswer ? "offline" : "ok" });
      },
      project: {
        read: () => local,
        hasWork: () => local !== "",
        open: (data) => {
          if (data === "unreadable") return false;
          local = data as string;
          changed();
          return true;
        },
        clear: () => {
          local = "";
          changed();
        },
        subscribe: (run) => {
          changed = run;
          return () => (changed = () => {});
        },
      },
      readMeta: () => meta,
      writeMeta: (next) => (meta = next),
      onState: (state) => states.push(state),
    });
    running.push(sync);
    return sync;
  };
  const edit = (to: string) => {
    local = to;
    changed();
  };
  const pass = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
  const last = () => states.at(-1)?.status;

  beforeEach(() => {
    vi.useFakeTimers();
    account = null;
    local = "";
    meta = null;
    states = [];
    fail = null;
    loseAnswer = false;
    saves = 0;
    changed = () => {};
    running = [];
  });
  afterEach(() => {
    running.forEach((s) => s.stop());
    vi.useRealTimers();
  });

  it("saves work made before the account at once, then after each pause", async () => {
    local = "old work";
    start();
    await pass();
    expect(account?.data).toBe("old work");
    edit("a");
    expect(last()).toBe("saving");
    await pass(QUIET_MS - 1);
    edit("b");
    await pass(QUIET_MS - 1);
    expect(account?.data).toBe("old work");
    await pass(1);
    expect(account?.data).toBe("b");
    expect(saves).toBe(2);
    expect(last()).toBe("saved");
    expect(meta).toMatchObject({ base: account?.revision, dirty: false });
  });

  it("doesn't wait for a pause that never comes", async () => {
    start();
    await pass();
    for (let ms = 0; ms <= LONGEST_MS; ms += 500) {
      edit(`at ${ms}`);
      await pass(500);
    }
    expect(saves).toBeGreaterThan(0);
  });

  it("opens the account's copy without saving it back", async () => {
    account = remoteOf("r1");
    start();
    await pass(LONGEST_MS);
    expect([local, saves, last()]).toEqual(["theirs", 0, "saved"]);
  });

  it("keeps trying while offline", async () => {
    start();
    await pass();
    fail = { result: "offline" };
    edit("a");
    await pass(QUIET_MS);
    expect(last()).toBe("offline");
    fail = null;
    await pass(RETRY_MS);
    expect([account?.data, last()]).toEqual(["a", "saved"]);
  });

  it("recognises its own save when the answer was lost", async () => {
    start();
    await pass();
    loseAnswer = true;
    edit("a");
    await pass(QUIET_MS);
    loseAnswer = false;
    edit("b");
    await pass(RETRY_MS);
    expect([account?.data, last()]).toEqual(["b", "saved"]);
  });

  it("asks when another device saved first, and does as told", async () => {
    for (const [copy, kept] of [
      ["device", "mine"],
      ["account", "theirs"],
    ] as const) {
      account = null;
      meta = null;
      local = "";
      const sync = start();
      await pass();
      account = remoteOf("r9");
      edit("mine");
      await pass(QUIET_MS);
      expect(last()).toBe("conflict");
      expect(account.data).toBe("theirs");
      sync.choose(copy);
      await pass();
      expect([account.data, local, last()]).toEqual([kept, kept, "saved"]);
      sync.stop();
    }
  });

  it("never saves over a project it can't read, or once signed out", async () => {
    account = remoteOf("r1", "unreadable");
    start();
    await pass();
    edit("a");
    await pass(LONGEST_MS);
    expect([last(), saves]).toEqual(["unreadable", 0]);
    account = null;
    meta = null;
    local = "";
    start();
    await pass();
    fail = { result: "signedOut" };
    edit("a");
    await pass(LONGEST_MS + RETRY_MS);
    expect([last(), saves]).toEqual(["signedOut", 1]);
    expect(meta).toMatchObject({ dirty: true });
  });

  it("saves at once when asked, and says whether all is saved", async () => {
    const sync = start();
    await pass();
    edit("a");
    expect(await sync.flush()).toBe(true);
    expect(account?.data).toBe("a");
    fail = { result: "offline" };
    edit("b");
    expect(await sync.flush()).toBe(false);
  });
});
