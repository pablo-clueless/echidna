"use client";

import { useTranslations } from "next-intl";
import { LogOut } from "lucide-react";

import { IconButton } from "@/components/app/IconButton";
import { postForm } from "./postForm";

/** Ends the session on this device and goes to the home page. */
export const SignOut = () => {
  const t = useTranslations("Studio");
  const signOut = async () => {
    // A full load, so nothing shown to the signed-in person is kept.
    if ((await postForm("/api/auth/sign-out", {})) === "ok") window.location.assign("/");
  };
  return (
    <IconButton label={t("signOut")} onClick={() => void signOut()}>
      <LogOut />
    </IconButton>
  );
};
