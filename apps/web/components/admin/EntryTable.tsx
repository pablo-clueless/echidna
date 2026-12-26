import { approve, decline, erase } from "@/app/[locale]/admin/actions";
import type { ListedEntry, Status } from "@/lib/waitlist/store";
import { Badge } from "@/components/ui/badge";
import { ActionForm } from "./ActionForm";

export const STATUS_LABEL: Record<Status, string> = {
  waiting: "Waiting",
  approved: "Approved",
  declined: "Declined",
  unconfirmed: "Unconfirmed",
};

const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

type Props = {
  entries: ListedEntry[];
  /** Shows people with access, and whether they have used it, rather than the waitlist. */
  users?: boolean;
};

/** People, with what the admin can do about each. */
export const EntryTable = ({ entries, users = false }: Props) => (
  <div className="relative overflow-x-auto border">
    <table className="w-full text-left text-sm select-text">
      <thead className="text-muted-foreground border-b">
        <tr className="*:px-3 *:py-2 *:font-medium">
          <th>Email</th>
          {!users && <th>Wants to build</th>}
          <th>{users ? "Access since" : "Joined"}</th>
          <th>{users ? "First signed in" : "Status"}</th>
          <th>
            <span className="sr-only">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {entries.map((e) => (
          <tr key={e.id} className="border-b align-top *:px-3 *:py-2 last:border-b-0">
            <td className="min-w-48 break-all">{e.email}</td>
            {!users && (
              <td className="text-muted-foreground max-w-80 min-w-40 wrap-break-word">{e.note}</td>
            )}
            <td className="whitespace-nowrap tabular-nums">
              {day.format((users && e.decidedAt) || e.createdAt)} · {e.locale}
            </td>
            <td className="whitespace-nowrap tabular-nums">
              {!users ? (
                <Badge variant="outline">{STATUS_LABEL[e.status]}</Badge>
              ) : e.signedInAt ? (
                day.format(e.signedInAt)
              ) : (
                <span className="text-muted-foreground">Not yet</span>
              )}
            </td>
            <td>
              <div className="flex justify-end gap-2">
                {(e.status === "waiting" || e.status === "declined") && (
                  <ActionForm key="approve" action={approve} id={e.id} variant="default">
                    Approve
                  </ActionForm>
                )}
                {e.status === "waiting" && (
                  <ActionForm key="decline" action={decline} id={e.id}>
                    Decline
                  </ActionForm>
                )}
                {e.status === "approved" && (
                  <ActionForm key="revoke" action={decline} id={e.id} confirm="Really revoke?">
                    Revoke access
                  </ActionForm>
                )}
                <ActionForm
                  key="erase"
                  action={erase}
                  id={e.id}
                  confirm="Really delete?"
                  variant="destructive"
                >
                  Delete
                </ActionForm>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
    {!entries.length && (
      <p className="text-muted-foreground p-6 text-center text-sm">Nobody here.</p>
    )}
  </div>
);
