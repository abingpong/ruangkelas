import type { Metadata } from "next";
import { headers } from "next/headers";
import { AppInstallProvider } from "../components/install-app";
import "./globals.css";
import "./class-glass.css";

export const metadata: Metadata = {
  title: "TKC 25 Sinau - Teknik Komputer",
  description: "Jadwal, tugas, dan materi kuliah dalam satu ruang.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: { url: "/app-icons/icon-192.png", sizes: "192x192", type: "image/png" },
    apple: { url: "/app-icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
  },
  appleWebApp: { capable: true, title: "TKC 25 Sinau" },
};
const themeScript=`(function(){try{var t=localStorage.getItem("tkc_theme");if(t==="dark"||(!t&&window.matchMedia("(prefers-color-scheme: dark)").matches)){document.documentElement.setAttribute("data-theme","dark");}else if(t==="light"){document.documentElement.setAttribute("data-theme","light");}}catch(e){}})();`;
export default async function Layout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-csp-nonce") ?? undefined;
  return <html lang="id" suppressHydrationWarning>
    <head><script nonce={nonce} dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
    <body><AppInstallProvider>{children}</AppInstallProvider></body>
  </html>;
}
