import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Supabase and Next.js are stubbed out; `error` is what Supabase answers.
const context = vi.hoisted(() => ({
  error: null as { code: string } | null,
  isDemo: false,
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
}));

vi.mock("@/server/auth/supabase", () => ({
  createSupabaseServerClient: async () => ({
    auth: {
      resetPasswordForEmail: context.resetPasswordForEmail,
      updateUser: context.updateUser,
      exchangeCodeForSession: async () => ({
        data: {
          user: context.error
            ? null
            : { id: "user-1", email: "a@example.com", user_metadata: {} },
        },
        error: context.error,
      }),
    },
  }),
}));
vi.mock("@/server/auth/session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/auth/session")>()),
  requireUser: async () => ({ id: "user-1", isDemo: context.isDemo }),
}));
vi.mock("@/server/services/users", () => ({ upsertUser: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));

const { requestPasswordReset, setNewPassword } =
  await import("@/server/auth/actions");
const { GET: callback } = await import("@/app/auth/callback/route");

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://callback.example");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  vi.spyOn(console, "error").mockImplementation(() => {});
  context.error = null;
  context.isDemo = false;
  const answer = async () => ({ data: {}, error: context.error });
  context.resetPasswordForEmail.mockReset().mockImplementation(answer);
  context.updateUser.mockReset().mockImplementation(answer);
});

describe("requestPasswordReset", () => {
  it("emails a link that returns to choosing a new password", async () => {
    const state = await requestPasswordReset(
      undefined,
      form({ email: " A@Example.com " }),
    );
    expect(context.resetPasswordForEmail).toHaveBeenCalledWith(
      "a@example.com",
      {
        redirectTo:
          "https://callback.example/auth/callback?next=%2Fnew-password",
      },
    );
    // Worded the same whether or not the account exists.
    expect(state?.notice).toMatch(/^If a@example.com has an account/);
  });

  it("sends nothing for an invalid address", async () => {
    const state = await requestPasswordReset(
      undefined,
      form({ email: "nope" }),
    );
    expect(state?.fieldErrors?.email).toBe("Enter a valid email address.");
    expect(context.resetPasswordForEmail).not.toHaveBeenCalled();
  });

  it("says so when the email couldn't be sent", async () => {
    context.error = { code: "over_email_send_rate_limit" };
    const state = await requestPasswordReset(
      undefined,
      form({ email: "a@example.com" }),
    );
    expect(state?.notice).toBeUndefined();
    expect(state?.error).toMatch(/too many attempts/i);
    expect(state?.values?.email).toBe("a@example.com");
  });
});

describe("setNewPassword", () => {
  it("saves the password", async () => {
    const state = await setNewPassword(
      undefined,
      form({ password: "correct horse" }),
    );
    expect(context.updateUser).toHaveBeenCalledWith({
      password: "correct horse",
    });
    expect(state?.notice).toMatch(/^Password changed/);
  });

  it("applies the same rules as sign-up, and explains a repeated password", async () => {
    const short = await setNewPassword(undefined, form({ password: "short" }));
    expect(short?.fieldErrors?.password).toBe("Use at least 8 characters.");
    expect(context.updateUser).not.toHaveBeenCalled();

    context.error = { code: "same_password" };
    const same = await setNewPassword(
      undefined,
      form({ password: "correct horse" }),
    );
    expect(same?.error).toMatch(/current password/);
  });

  it("does nothing in a demo workspace", async () => {
    context.isDemo = true;
    await expect(
      setNewPassword(undefined, form({ password: "correct horse" })),
    ).rejects.toThrow("redirect:/overview");
    expect(context.updateUser).not.toHaveBeenCalled();
  });
});

describe("the emailed link", () => {
  const open = async (query: string) => {
    const url = `https://callback.example/auth/callback?${query}`;
    const response = await callback(new NextRequest(url));
    return response.headers.get("location")?.replace(/^https:\/\/[^/]+/, "");
  };

  it("leads to choosing a new password", async () => {
    expect(await open("code=abc&next=%2Fnew-password")).toBe("/new-password");
  });

  it("offers a new link when it has expired or was opened elsewhere", async () => {
    expect(await open("next=%2Fnew-password&error_code=otp_expired")).toBe(
      "/forgot-password?error=link",
    );
    context.error = { code: "bad_code_verifier" };
    expect(await open("code=abc&next=%2Fnew-password")).toBe(
      "/forgot-password?error=link",
    );
    expect(await open("code=abc&next=%2Foverview")).toBe(
      "/login?error=confirmation",
    );
  });
});
