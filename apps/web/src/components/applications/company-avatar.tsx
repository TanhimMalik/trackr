"use client";

import { logoWebsites } from "@trackr/domain";
import Image from "next/image";
import { useCallback, useState } from "react";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

const tile =
  "flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md border";

// Websites known to have no logo, shared by every avatar for the session so a
// missing logo is requested once rather than by every card that shows it.
const missingLogos = new Set<string>();

/**
 * A company's logo, served through Callback's own logo route, from its saved
 * website or the one its name suggests, with initials as the fallback. Logos
 * sit on a white tile in both themes so dark marks stay visible.
 */
export function CompanyAvatar({
  name,
  domain,
  className,
}: {
  name: string;
  domain?: string | null;
  className?: string;
}) {
  const [failed, setFailed] = useState<readonly string[]>([]);
  const markMissing = useCallback((missing: string) => {
    missingLogos.add(missing);
    setFailed((sites) => [...sites, missing]);
  }, []);
  const site = logoWebsites(name, domain).find(
    (candidate) => !failed.includes(candidate) && !missingLogos.has(candidate),
  );

  // Catches images that failed before React attached the error handler.
  const checkLoaded = useCallback(
    (image: HTMLImageElement | null) => {
      if (site && image?.complete && image.naturalWidth === 0) {
        markMissing(site);
      }
    },
    [site, markMissing],
  );

  if (!site) {
    return (
      <span
        aria-hidden="true"
        className={cn(
          tile,
          "bg-muted text-xs font-semibold text-muted-foreground",
          className,
        )}
      >
        {initials(name)}
      </span>
    );
  }

  return (
    <span aria-hidden="true" className={cn(tile, "bg-white", className)}>
      <Image
        key={site}
        ref={checkLoaded}
        src={`/api/logos/${site}`}
        alt=""
        width={32}
        height={32}
        unoptimized
        className="size-full object-contain"
        onError={() => markMissing(site)}
      />
    </span>
  );
}
