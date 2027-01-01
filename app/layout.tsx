import type { Metadata, Viewport } from "next";
import "@fontsource-variable/dm-sans/wght.css";
import "@fontsource-variable/newsreader/wght.css";
import "katex/dist/katex.min.css";
import "./globals.css";
import { ReaderProvider } from "@/components/ReaderProvider";
import { readerConnection } from "@/lib/archive";

export const metadata: Metadata = {
  title: { default: "Lattice", template: "%s · Lattice" },
  description: "Explore visual research explainers across physics, math, astronomy, and materials science.",
  applicationName: "Lattice",
  manifest: "/manifest.json",
  icons: { icon: "/favicon.png", apple: "/icons/lattice-192.png" },
};

export const viewport: Viewport = {
  themeColor: "#121319",
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#content">Skip to content</a>
        <ReaderProvider connection={readerConnection()}>{children}</ReaderProvider>
      </body>
    </html>
  );
}
