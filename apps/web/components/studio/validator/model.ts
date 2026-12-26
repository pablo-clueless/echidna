import { compareViolations, type Violation } from "@echidna/core";

export type VerdictKey = "fail" | "likelyFail" | "warn";

/**
 * Keeps only actionable violations (warn and fail), ordered worst first.
 * @param violations - Raw rule-engine output, including passes.
 * @returns Issues sorted for display.
 */
export const toIssues = (violations: readonly Violation[]): Violation[] =>
  violations.filter((v) => v.severity !== "pass").sort(compareViolations);

/**
 * Counts issues by severity for the validator's summary.
 * @param issues - Warn and fail issues.
 * @returns Fail and warn totals.
 */
export const countIssues = (issues: readonly Violation[]): { fails: number; warns: number } => ({
  fails: issues.filter((v) => v.severity === "fail").length,
  warns: issues.filter((v) => v.severity === "warn").length,
});

/**
 * Picks the message key for a verdict, softening fails that rest only on estimated data.
 * @param violation - A warn or fail issue.
 * @returns The `Studio.validator` message key for its label.
 */
export const verdictKey = (violation: Violation): VerdictKey =>
  violation.severity === "fail" ? (violation.estimated ? "likelyFail" : "fail") : "warn";
