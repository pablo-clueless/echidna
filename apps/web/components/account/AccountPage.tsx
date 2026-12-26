import type { ReactNode } from "react";

import { SiteHeader } from "@/components/home/SiteHeader";

type Props = { title: string; body: string; children: ReactNode };

/** The page around the waitlist and sign-in forms, under the home page's header. */
export const AccountPage = ({ title, body, children }: Props) => (
  <div className="band-paper flex min-h-dvh flex-col">
    <div className="home">
      <SiteHeader />
    </div>
    <main className="mx-auto grid w-full max-w-md flex-1 content-center gap-8 px-4 py-12">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-balance">{title}</h1>
        <p className="text-muted-foreground mt-3 text-pretty">{body}</p>
      </div>
      {children}
    </main>
  </div>
);
