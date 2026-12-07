import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  manifest: "/manifest.webmanifest",
  title: "Brasil Burguer — O Brasil em cada mordida",
  description: "Clássicos caprichados, hambúrgueres artesanais e batatas. Conheça o cardápio da Brasil Burguer e escolha seu favorito.",
  icons: {
    apple: "/brasil-burguer/icone-180.png",
    icon: "/brasil-burguer/icone-v2.svg",
    shortcut: "/brasil-burguer/icone-v2.svg",
  },
  appleWebApp: { capable: true, title: "Brasil Burguer", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#2c090d" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="antialiased">{children}</body>
    </html>
  );
}
