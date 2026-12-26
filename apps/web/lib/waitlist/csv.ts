import type { Entry } from "./store";

/** Quotes a cell. One a spreadsheet would run as a formula gets an apostrophe first, as people choose what they type. */
const cell = (value: string): string =>
  `"${(/^[\s]*[=+\-@]/.test(value) ? `'${value}` : value).replaceAll('"', '""')}"`;

/**
 * Entries as a CSV file.
 * @param entries - Entries to write.
 * @returns The file's text.
 */
export const waitlistCsv = (entries: Entry[]): string =>
  [
    ["email", "status", "language", "note", "joined", "decided"],
    ...entries.map((e) => [
      e.email,
      e.status,
      e.locale,
      e.note ?? "",
      e.createdAt.toISOString(),
      e.decidedAt?.toISOString() ?? "",
    ]),
  ]
    .map((row) => `${row.map(cell).join(",")}\r\n`)
    .join("");
