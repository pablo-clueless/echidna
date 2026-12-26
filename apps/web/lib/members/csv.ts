import type { ListedMember } from "./store";

/** Quotes a cell. One a spreadsheet would run as a formula gets an apostrophe first, as people choose what they type. */
const cell = (value: string): string =>
  `"${(/^[\s]*[=+\-@]/.test(value) ? `'${value}` : value).replaceAll('"', '""')}"`;

/**
 * Members as a CSV file.
 * @param members - Members to write.
 * @returns The file's text.
 */
export const membersCsv = (members: ListedMember[]): string =>
  [
    ["email", "status", "language", "note", "added", "first signed in", "last saved"],
    ...members.map((m) => [
      m.email,
      m.blockedAt ? "blocked" : "active",
      m.locale,
      m.note ?? "",
      m.createdAt.toISOString(),
      m.signedInAt?.toISOString() ?? "",
      m.savedAt?.toISOString() ?? "",
    ]),
  ]
    .map((row) => `${row.map(cell).join(",")}\r\n`)
    .join("");
