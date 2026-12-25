import Link from "next/link";
import { FocusedPage } from "@/components/layout/focused-page";
import { DEMO_PATH } from "@/lib/auth/routes";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <FocusedPage
      home="/"
      footer={
        <p className="text-muted-foreground">
          Just looking around?{" "}
          <Link href={DEMO_PATH} prefetch={false} className="link">
            Try the demo
          </Link>
          , no account needed.
        </p>
      }
    >
      {children}
    </FocusedPage>
  );
}
