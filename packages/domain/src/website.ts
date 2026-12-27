import { normalizeCompanyName } from "./normalize/company";

// Companies whose website isn't their name, by name as normalizeCompanyName
// writes it, or by the address they send mail from.
const WEBSITES: Partial<Record<string, string>> = {
  "amazon.jobs": "amazon.com",
  "facebook.com": "meta.com",
  "alice olivia": "aliceandolivia.com",
  "allied universal": "aus.com",
  "barnard college": "barnard.edu",
  beaconfire: "beaconfireinc.com",
  cassidy: "cassidyai.com",
  clear: "clearme.com",
  "clearing house": "theclearinghouse.org",
  decisionpoint: "decisionpointcorp.com",
  gauntlet: "gauntlet.xyz",
  handshake: "joinhandshake.com",
  mabstoa: "mta.info",
  merge: "merge.dev",
  "metropolitan transportation authority": "mta.info",
  "mount sinai health system": "mountsinai.org",
  "mta headquarters": "mta.info",
  "municipal credit union": "nymcu.org",
  "new york city fire pension fund": "nyc.gov",
  nominal: "nominal.io",
  "north cloud": "north.cloud",
  "nyc office of the mayor": "nyc.gov",
  nyp: "nyp.org",
  "oscar health": "hioscar.com",
  "pretty good ai": "prettygoodai.com",
  "radicle health": "radicle-health.com",
  usastaffing: "usajobs.gov",
  wex: "wexinc.com",
};

/** The website a company most likely has: "Affirm" → affirm.com, "Scale AI" → scale.ai. */
function websiteFromName(name: string): string | null {
  // "North.Cloud" is its own address.
  if (/^[a-z0-9-]+\.[a-z]{2,}$/i.test(name)) return name.toLowerCase();
  const normalized = normalizeCompanyName(name);
  if (WEBSITES[normalized]) return WEBSITES[normalized];
  const [, beforeAi] = /^(.+) ai$/.exec(normalized) ?? [];
  const label = (beforeAi ?? normalized).replace(/ /g, "");
  return label ? `${label}.${beforeAi ? "ai" : "com"}` : null;
}

/**
 * Websites to look for a company's logo on, best first. The one made from its
 * name is a guess, so it is only for logos and never saved.
 */
export function logoWebsites(name: string, domain?: string | null): string[] {
  const known = domain ? (WEBSITES[domain] ?? domain) : null;
  const sites = [known, websiteFromName(name)].filter((site) => site !== null);
  return [...new Set(sites)];
}
