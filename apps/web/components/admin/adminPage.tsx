import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { AccountPage } from "@/components/account/AccountPage";
import { AdminSidebar, type Section } from "./AdminSidebar";
import { adminState } from "@/lib/server/admin";
import { counts } from "@/lib/waitlist/store";
import { totpUri } from "@/lib/server/totp";
import { UnlockForm } from "./UnlockForm";
import { db } from "@/lib/server/db";
import { QrCode } from "./QrCode";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** The page number and search text in a back office address. */
export const readQuery = async (params: SearchParams) => {
  const query = await params;
  return {
    query,
    search: typeof query.search === "string" ? query.search : "",
    page: Math.max(1, Math.min(10_000, Math.trunc(Number(query.page)) || 1)),
  };
};

/**
 * A page of the back office. Every page goes through here, as a layout isn't run again on each visit and so can't guard
 * what is under it. Anyone but the admin is told the page doesn't exist.
 * @param section - Which section it is, for the sidebar.
 * @param content - Makes the page; only called once the admin has entered a code.
 */
export const adminPage = async (section: Section, content: () => Promise<ReactNode>) => {
  const state = await adminState();
  if (state.step === "none") notFound();
  if (state.step === "code") {
    return (
      <AccountPage
        title="Back office"
        body={
          state.newKey
            ? "Scan this with an authenticator app, then enter the code it shows. You'll need the app each time you come back."
            : "Enter the code from your authenticator app."
        }
      >
        {state.newKey && (
          <div className="grid justify-items-center gap-3 border p-4 text-sm">
            <QrCode
              text={totpUri(state.newKey, state.email)}
              label="QR code for your authenticator app"
            />
            <p className="text-muted-foreground">Can&apos;t scan it? Type in this key instead:</p>
            <code data-testid="totp-key" className="text-center font-mono break-all select-all">
              {state.newKey}
            </code>
            <a href={totpUri(state.newKey, state.email)}>On your phone? Open it in the app</a>
          </div>
        )}
        <UnlockForm />
      </AccountPage>
    );
  }

  const [totals, page] = await Promise.all([counts(db()), content()]);
  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <AdminSidebar section={section} email={state.email} totals={totals} />
      <main className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] content-start gap-6 p-4 sm:p-6 lg:p-8">
        {page}
      </main>
    </div>
  );
};
