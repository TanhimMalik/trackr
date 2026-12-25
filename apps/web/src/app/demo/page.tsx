import type { Metadata } from "next";
import Link from "next/link";
import { StartDemoButton } from "@/components/landing/start-demo-button";
import { FocusedPage } from "@/components/layout/focused-page";

export const metadata: Metadata = { title: "Demo" };

/**
 * A shareable link straight into a demo workspace. The demo starts from the
 * browser rather than on the request itself, so link previews and crawlers
 * never create one.
 */
export default function DemoPage() {
  return (
    <FocusedPage
      home="/"
      footer={
        <Link href="/" className="w-fit link">
          Learn about Callback first
        </Link>
      }
    >
      <div className="space-y-5">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">
            Opening the demo
          </h1>
          <p className="text-muted-foreground">
            A private workspace with sample data, just for you. No sign-up
            needed.
          </p>
        </div>
        <StartDemoButton
          autoStart
          label="Open the demo"
          className="items-start"
        />
      </div>
    </FocusedPage>
  );
}
