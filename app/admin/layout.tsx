import type { Metadata } from "next";

export const metadata: Metadata = {
  manifest: "/admin/manifest.webmanifest",
  title: "Pedidos — Brasil Burguer Admin",
  appleWebApp: { capable: true, title: "Brasil Burguer Admin", statusBarStyle: "default" },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
