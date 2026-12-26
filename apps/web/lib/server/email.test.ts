import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { sendEmail } from "./email";

vi.mock("server-only", () => ({}));

const email = { to: "a@example.com", subject: "Hi", text: "Text", html: "<p>Text</p>" };
const send = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal("fetch", send);
  vi.stubEnv("MAIL_DIR", "");
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("BREVO_API_KEY", "key");
  vi.stubEnv("EMAIL_FROM", "hello@example.com");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  send.mockReset();
});

it("sends through Brevo", async () => {
  send.mockResolvedValue(new Response("{}", { status: 201 }));
  await sendEmail(email);
  const [url, init] = send.mock.calls[0]!;
  expect(url).toBe("https://api.brevo.com/v3/smtp/email");
  expect(init?.headers).toMatchObject({ "api-key": "key" });
  expect(JSON.parse(init?.body as string)).toEqual({
    sender: { name: "Echidna", email: "hello@example.com" },
    to: [{ email: "a@example.com" }],
    subject: "Hi",
    htmlContent: "<p>Text</p>",
    textContent: "Text",
  });
});

it.each([
  ["Echidna Studio <hello@example.com>", "Echidna Studio"],
  ["<hello@example.com>", "Echidna"],
])("takes a sender written as %s", async (from, name) => {
  vi.stubEnv("EMAIL_FROM", from);
  send.mockResolvedValue(new Response("{}", { status: 201 }));
  await sendEmail(email);
  const body = JSON.parse(send.mock.calls[0]![1]?.body as string) as { sender: unknown };
  expect(body.sender).toEqual({ name, email: "hello@example.com" });
});

it("says why Brevo refused", async () => {
  send.mockResolvedValue(new Response('{"message":"unrecognised IP address"}', { status: 401 }));
  await expect(sendEmail(email)).rejects.toThrow('401 {"message":"unrecognised IP address"}');
});

it("fails on a hosted deployment without a key, rather than printing the email", async () => {
  vi.stubEnv("BREVO_API_KEY", "");
  await expect(sendEmail(email)).rejects.toThrow("not set");
  expect(send).not.toHaveBeenCalled();
});
