import type { Metadata } from "next";
import { Barlow, Barlow_Semi_Condensed } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const sans = Barlow({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
});
const condensed = Barlow_Semi_Condensed({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-condensed",
});

const description =
  "Automatic job application tracking from your browser and inbox.";

export const metadata: Metadata = {
  // Absolute URLs for link previews; falls back for builds without the env.
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  ),
  title: {
    default: "Callback · Job application tracker",
    template: "%s · Callback",
  },
  description,
  openGraph: {
    type: "website",
    siteName: "Callback",
    title: "Callback · See where every job application stands",
    description,
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // next-themes sets the theme class before hydration.
    <html
      lang="en"
      className={`${sans.variable} ${condensed.variable}`}
      suppressHydrationWarning
    >
      <body>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          {/* On phones, above the navigation along the bottom edge. */}
          <Toaster
            position="bottom-right"
            mobileOffset={{ bottom: "4.5rem" }}
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
