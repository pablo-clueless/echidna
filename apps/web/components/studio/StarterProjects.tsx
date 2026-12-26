"use client";

import { starterProjects } from "@echidna/library";
import { useTranslations } from "next-intl";

import { useProjectStore } from "@/stores/project";
import { Button } from "@/components/ui/button";
import { buildKey } from "@/lib/messageKeys";

/** Whether a dev board is offered through its starter projects rather than as a bare board to start from. */
export const hasStarterProjects = (specId: string) => specId.startsWith("raspberry-pi");

/** Raspberry Pi projects to start from, each loading the board with its modules plugged in. */
export const StarterProjects = () => {
  const t = useTranslations("Studio.schematic");
  const tBuilds = useTranslations("Builds");
  return (
    <div role="group" aria-label={t("piProjects")} className="grid gap-1">
      <p className="text-muted-foreground text-xs font-medium">{t("piProjects")}</p>
      <div className="flex flex-wrap justify-center gap-1.5">
        {starterProjects.map((project) => (
          <Button
            key={project.id}
            size="xs"
            variant="ghost"
            onClick={() => useProjectStore.getState().loadBuild(project.id)}
          >
            {tBuilds(`${buildKey(project.id)}.name`)}
          </Button>
        ))}
      </div>
    </div>
  );
};
