import type { Metadata } from "next";

import { adminPage, readQuery, type SearchParams } from "@/components/admin/adminPage";
import { AddUserForm } from "@/components/admin/AddUserForm";
import { EntryTable } from "@/components/admin/EntryTable";
import { SearchForm } from "@/components/admin/SearchForm";
import { Pager } from "@/components/admin/Pager";
import { list } from "@/lib/waitlist/store";
import { db } from "@/lib/server/db";

export const metadata: Metadata = { title: "Users", robots: { index: false } };

type Props = { searchParams: SearchParams };

/** The people who can open the studio, and a way to add one. */
const UsersAdminPage = ({ searchParams }: Props) =>
  adminPage("users", async () => {
    const { search, page } = await readQuery(searchParams);
    const { entries, total } = await list(db(), { status: "approved", search, page });
    return (
      <>
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Users</h1>
          <SearchForm search={search} />
        </header>
        <AddUserForm />
        <EntryTable entries={entries} users />
        <Pager pathname="/admin/users" query={search ? { search } : {}} page={page} total={total} />
      </>
    );
  });

export default UsersAdminPage;
