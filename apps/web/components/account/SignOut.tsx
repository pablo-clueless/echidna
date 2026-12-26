"use client";

import { useTranslations } from "next-intl";
import { LogOut } from "lucide-react";

import { finishSaving, forgetProject } from "@/stores/sync";
import { IconButton } from "@/components/app/IconButton";
import { postForm } from "./postForm";

/** Saves the project, ends the session on this device and goes to the home page. */
export const SignOut = () => {
  const t = useTranslations("Studio");
  const signOut = async () => {
    await finishSaving();
    if ((await postForm("/api/auth/sign-out", {})) !== "ok") return;
    forgetProject();
    // A full load, so nothing shown to the signed-in person is kept.
    window.location.assign("/");
  };
  return (
    <IconButton label={t("signOut")} onClick={() => void signOut()}>
      <LogOut />
    </IconButton>
  );
};
