"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isNavItemActive, navigation } from "./navigation";

/** The main sections: in the header, or along the bottom edge on phones. */
export function MainNav({ reviewCount }: { reviewCount: number }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className="flex max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:border-t max-md:bg-card max-md:px-1 max-md:pb-[env(safe-area-inset-bottom)] md:h-full"
    >
      {navigation.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={isNavItemActive(pathname, href) ? "page" : undefined}
          className="relative flex items-center justify-center gap-1.5 text-muted-foreground transition-colors outline-none ring-inset after:absolute after:inset-x-0 after:h-[3px] hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:text-foreground aria-[current=page]:after:bg-foreground max-md:h-13 max-md:flex-auto max-md:font-condensed max-md:text-xs max-md:font-semibold max-md:after:top-0 md:px-2 md:font-medium md:after:bottom-0 lg:px-3"
        >
          {label}
          {href === "/review" && reviewCount > 0 && (
            <span className="min-w-4.5 rounded-full bg-now px-1 text-center font-condensed text-xs leading-4.5 font-semibold text-now-foreground tabular-nums">
              {reviewCount}
              <span className="sr-only"> waiting</span>
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}
