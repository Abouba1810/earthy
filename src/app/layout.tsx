import type { Metadata, Viewport } from "next";
import { Nunito, Fredoka, IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/context/AppContext";
import { Toast } from "@/components/ui/Toast";
import { PwaRegister } from "@/components/PwaRegister";

const nunito = Nunito({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800", "900"], variable: "--font-sans", display: "swap" });
const fredoka = Fredoka({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-display", display: "swap" });
const plexAr = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-arabic",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Earthy · See closer. Act locally. Grow further.",
  description:
    "Explore your surroundings, join local community missions and build an Impact Passport of verified contributions.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Earthy", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#2F8CFF",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" dir="ltr">
      <body suppressHydrationWarning className={`${nunito.variable} ${fredoka.variable} ${plexAr.variable} font-sans antialiased`}>
        <AppProvider>
          <PwaRegister />
          {children}
          <Toast />
        </AppProvider>
      </body>
    </html>
  );
}
