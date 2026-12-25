import type { Metadata } from "next";
import { FocusedPage } from "@/components/layout/focused-page";
import { EXTENSION_ID_PATTERN } from "@/lib/extension/browser-label";
import { requireUser } from "@/server/auth/session";
import { ConnectExtension } from "./connect-extension";

export const metadata: Metadata = { title: "Connect extension" };

/**
 * Where the extension's "Connect account" button leads. Signing in happens
 * first if needed; authorizing hands the extension a one-time code.
 */
export default async function ConnectExtensionPage({
  searchParams,
}: PageProps<"/extension/connect">) {
  const user = await requireUser();
  const { ext } = await searchParams;
  const extensionId = typeof ext === "string" ? ext : "";

  return (
    <FocusedPage home="/overview">
      {EXTENSION_ID_PATTERN.test(extensionId) ? (
        <ConnectExtension
          extensionId={extensionId}
          account={user.email ?? "your demo workspace"}
        />
      ) : (
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">
            This link isn&apos;t complete
          </h1>
          <p className="text-muted-foreground">
            Open the Callback extension and choose Connect account to start
            here.
          </p>
        </div>
      )}
    </FocusedPage>
  );
}
