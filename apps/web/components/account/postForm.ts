/** What a public form's request came to: accepted, or why not. */
export type FormResult = "ok" | "email" | "limited" | "invalid" | "failed";

/**
 * Sends a form to the app's API as JSON.
 * @param url - Endpoint.
 * @param data - What to send.
 * @returns How it went.
 */
export const postForm = async (url: string, data: unknown): Promise<FormResult> => {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (response.ok) return "ok";
    const { error } = (await response.json()) as { error?: FormResult };
    return error === "email" || error === "limited" || error === "invalid" ? error : "failed";
  } catch {
    return "failed";
  }
};
