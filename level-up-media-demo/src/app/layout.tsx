import type { Metadata } from "next";
import { Barlow, Barlow_Condensed, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { SITE_DESCRIPTION, SITE_NAME, siteOrigin } from "@/lib/site";

// The LUM theme's pair, from the design handoff. Barlow Condensed 600 is
// the display face -- headings and every big numeral, always uppercase --
// and Barlow carries body text. Both are fixed-weight families rather than
// variable, so only the weights actually used are fetched.
//
// Geist and Bricolage Grotesque used to hold these two jobs and are gone:
// once the theme pointed --font-sans and --font-display at Barlow, nothing
// read their variables, so they were two families downloaded on every page
// load to be used by nothing.
const barlow = Barlow({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const barlowCondensed = Barlow_Condensed({
  variable: "--font-barlow-condensed",
  subsets: ["latin"],
  weight: ["600"],
});

// Kept: --font-mono still points here, for the handful of places that set
// code or an id in a fixed pitch.
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The LUM theme is one locked navy ground, so `dark` starts on. Nothing
    // the app draws depends on it any more: globals.css carries the one
    // theme on :root, and no component writes a `dark:` variant or a `.dark`
    // rule (decisions.md). ThemeProvider takes the class off for a
    // light-OS viewer, harmlessly. Set here rather than from a script: there
    // is no longer a stored choice to read, so nothing has to run before
    // paint.
    <html
      lang="en"
      className={`dark ${barlow.variable} ${barlowCondensed.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
