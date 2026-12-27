import { describe, expect, it } from "vitest";
import { logoWebsites } from "./website";

describe("logoWebsites", () => {
  it.each([
    ["Affirm", "affirm.com"],
    ["Modern Treasury", "moderntreasury.com"],
    ["Datadog, Inc.", "datadog.com"],
    ["Scale AI", "scale.ai"],
    ["EliseAI", "eliseai.com"],
    ["North.Cloud", "north.cloud"],
  ])("makes a website from the name %s", (name, site) => {
    expect(logoWebsites(name)).toEqual([site]);
  });

  it("knows companies whose website isn't their name", () => {
    expect(logoWebsites("Handshake")).toEqual(["joinhandshake.com"]);
    expect(logoWebsites("The Clearing House")).toEqual([
      "theclearinghouse.org",
    ]);
  });

  it("tries the saved website first, then the name", () => {
    expect(logoWebsites("MetLife", "metlifecareers.com")).toEqual([
      "metlifecareers.com",
      "metlife.com",
    ]);
    expect(logoWebsites("Merge", "mergelabs.example")[0]).toBe(
      "mergelabs.example",
    );
    expect(logoWebsites("Stripe", "stripe.com")).toEqual(["stripe.com"]);
  });

  it("swaps a mail-only address for the company's website", () => {
    expect(logoWebsites("Amazon", "amazon.jobs")).toEqual(["amazon.com"]);
  });

  it("has nothing to try for a name without letters", () => {
    expect(logoWebsites("🙂")).toEqual([]);
  });
});
