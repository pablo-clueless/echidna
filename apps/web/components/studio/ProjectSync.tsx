"use client";

import { Check, CloudAlert, LoaderCircle } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect } from "react";

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { chooseCopy, syncProject, useSyncStore } from "@/stores/sync";
import { useProjectStore } from "@/stores/project";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Saves the project to the signed-in person's account as they work, and asks which copy to keep when two differ. */
export const ProjectSync = ({ userId }: { userId: string }) => {
  const t = useTranslations("Studio.sync");
  const format = useFormatter();
  const state = useSyncStore((s) => s.state);

  useEffect(() => {
    let stop: (() => void) | undefined;
    const start = () => (stop ??= syncProject(userId));
    // The browser's own copy has to be open before it can be compared with the account's.
    const unsubscribe = useProjectStore.persist.onFinishHydration(start);
    if (useProjectStore.persist.hasHydrated()) start();
    return () => {
      unsubscribe();
      stop?.();
    };
  }, [userId]);

  const conflict = state?.status === "conflict" ? state : null;
  return (
    <AlertDialog open={conflict !== null}>
      <AlertDialogContent>
        <AlertDialogTitle>{t("conflict.title")}</AlertDialogTitle>
        <AlertDialogDescription>
          {conflict &&
            t("conflict.body", {
              time: format.dateTime(new Date(conflict.savedAt), {
                dateStyle: "medium",
                timeStyle: "short",
              }),
            })}
        </AlertDialogDescription>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => chooseCopy("device")}>
            {t("conflict.device")}
          </Button>
          <Button onClick={() => chooseCopy("account")}>{t("conflict.account")}</Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
};

/** Says whether the project is saved to the account. Trouble is spelt out; the rest is an icon on small screens. */
export const SyncStatus = () => {
  const t = useTranslations("Studio.sync");
  const status = useSyncStore((s) => s.state?.status);
  if (!status || status === "conflict") return null;
  const busy = status === "loading" || status === "saving";
  const trouble = !busy && status !== "saved";
  const Icon = busy ? LoaderCircle : trouble ? CloudAlert : Check;
  return (
    <span
      data-testid="sync-status"
      role={trouble ? "alert" : undefined}
      title={t(status)}
      className={cn(
        "flex min-w-0 items-center gap-1 text-xs",
        trouble ? "text-status-warn-text" : "text-muted-foreground",
      )}
    >
      <Icon aria-hidden className={cn("size-3.5 shrink-0", busy && "motion-safe:animate-spin")} />
      <span className="truncate max-lg:sr-only">{t(status)}</span>
    </span>
  );
};
