import "server-only";
import type { NextRequest } from "next/server";
import type * as z from "zod";

import { authSecret } from "./env";
import { sign } from "./crypto";

/** What the public forms' APIs answer with when they refuse. */
export type FormError = "email" | "limited" | "invalid" | "failed";

const MAX_FORM = 4096;

export const refuse = (error: FormError, status: number) => Response.json({ error }, { status });

/**
 * Reads a request's JSON body and checks its shape. Only JSON is taken, which another site's form can't send.
 * @param max - Longest body to take, in characters.
 * @returns The input, or null when it isn't what the schema wants.
 */
export const readInput = async <T extends z.ZodType>(
  request: NextRequest,
  schema: T,
  max = MAX_FORM,
): Promise<z.output<T> | null> => {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return null;
  const text = await request.text().catch(() => "");
  if (text.length > max) return null;
  try {
    const parsed = schema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};

/**
 * A key standing for the visitor's address, for limiting attempts without storing the address itself. The host sets the
 * header it reads, replacing whatever the visitor sent.
 */
export const visitorKey = (request: NextRequest): string => {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  return sign(authSecret(), "ip", ip);
};
