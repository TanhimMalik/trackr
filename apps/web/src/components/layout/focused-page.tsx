import Link from "next/link";
import { LogoMark } from "./logo";

/** A page with one thing to do on it, outside the app itself. */
export function FocusedPage({
  home,
  footer,
  children,
}: {
  /** Where the logo leads. */
  home: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col items-center px-4 py-10 sm:justify-center">
      <div className="flex w-full max-w-sm flex-col gap-5">
        <header>
          <Link
            href={home}
            className="flex w-fit items-center gap-2 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <LogoMark />
            <span className="text-base font-semibold tracking-tight">
              Callback
            </span>
          </Link>
        </header>
        <main className="rounded-md bg-card p-5 sm:p-6">{children}</main>
        {footer && <footer>{footer}</footer>}
      </div>
    </div>
  );
}
