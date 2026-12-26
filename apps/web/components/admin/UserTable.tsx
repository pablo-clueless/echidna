import { block, erase, unblock } from "@/app/[locale]/admin/actions";
import type { ListedMember } from "@/lib/members/store";
import { Badge } from "@/components/ui/badge";
import { ActionForm } from "./ActionForm";

const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

const DayCell = ({ date }: { date: Date | null }) => (
  <td className="whitespace-nowrap tabular-nums">
    {date ? day.format(date) : <span className="text-muted-foreground">Not yet</span>}
  </td>
);

/** People, with what the admin can do about each. */
export const UserTable = ({ users }: { users: ListedMember[] }) => (
  <div className="relative overflow-x-auto border">
    <table className="w-full text-left text-sm select-text">
      <thead className="text-muted-foreground border-b">
        <tr className="*:px-3 *:py-2 *:font-medium">
          <th>Email</th>
          <th>Added</th>
          <th>First signed in</th>
          <th>Last saved work</th>
          <th>
            <span className="sr-only">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {users.map((u) => (
          <tr key={u.id} className="border-b align-top *:px-3 *:py-2 last:border-b-0">
            <td className="min-w-48 break-all">
              {u.email} {u.blockedAt && <Badge variant="outline">Blocked</Badge>}
              {u.note && <p className="text-muted-foreground mt-1 wrap-break-word">{u.note}</p>}
            </td>
            <td className="whitespace-nowrap tabular-nums">
              {day.format(u.createdAt)} · {u.locale}
            </td>
            <DayCell date={u.signedInAt} />
            <DayCell date={u.savedAt} />
            <td>
              <div className="flex justify-end gap-2">
                {u.blockedAt ? (
                  <ActionForm key="unblock" action={unblock} id={u.id}>
                    Unblock
                  </ActionForm>
                ) : (
                  <ActionForm key="block" action={block} id={u.id} confirm="Really block?">
                    Block
                  </ActionForm>
                )}
                <ActionForm
                  key="erase"
                  action={erase}
                  id={u.id}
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
    {!users.length && <p className="text-muted-foreground p-6 text-center text-sm">Nobody here.</p>}
  </div>
);
