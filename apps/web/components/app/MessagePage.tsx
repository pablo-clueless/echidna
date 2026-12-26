import type { ReactNode } from "react";

type Props = { title: string; body?: string; children: ReactNode };

/** A page that only says something, such as that an address leads nowhere, with what to do next. */
export const MessagePage = ({ title, body, children }: Props) => (
  <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
    <h1 className="text-3xl font-semibold tracking-tight text-balance">{title}</h1>
    {body && <p className="text-muted-foreground max-w-md text-balance">{body}</p>}
    <div className="mt-2 flex flex-wrap justify-center gap-2">{children}</div>
  </main>
);
