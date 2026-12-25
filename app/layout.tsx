import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SmartClinic — Gestion du cabinet médical",
  description: "Gestion clinique en français : dossiers patients, agenda, consultations et facturation.",
  icons: {
    icon: [
      { url: "/favicon-smartclinic.svg", type: "image/svg+xml" },
      { url: "/favicon-smartclinic-32.png", type: "image/png", sizes: "32x32" },
    ],
    apple: [{ url: "/favicon-smartclinic-180.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr">
      <body className="flex h-[100dvh] overflow-hidden font-sans text-[#05070f] antialiased">
        {children}
      </body>
    </html>
  );
}
