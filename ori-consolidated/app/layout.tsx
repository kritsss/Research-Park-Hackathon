import type { Metadata } from "next";
import Link from "next/link";
import "leaflet/dist/leaflet.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ori",
  description:
    "A culture and navigation app for heritage-language speakers: documents, resources, phrases, recipes, myths, and stories.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>
        <header className="topbar">
          <Link href="/" className="brand">
            <span className="brand-mark">🪶</span>
            <span className="brand-name">Ori</span>
          </Link>
          <nav className="topnav" aria-label="Main navigation">
            <Link href="/document">Documents</Link>
            <Link href="/resources">Resources</Link>
            <Link href="/speaker">Phrases</Link>
            <Link href="/heritage">Roots</Link>
          </nav>
        </header>
        <main className="container">{children}</main>
        <footer className="footer">
          Ori · Built for RP 2026 Hackathon · Document triage + resources + culture learning
        </footer>
      </body>
    </html>
  );
}
