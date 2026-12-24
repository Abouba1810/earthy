import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { AppProvider } from "@/context/AppContext";
import { Toast } from "@/components/ui/Toast";
import { PwaRegister } from "@/components/PwaRegister";

const nunito = localFont({
  src: [{ path: "../fonts/nunito-latin.woff2", weight: "400 900", style: "normal" }],
  variable: "--font-sans",
  display: "swap",
});
const fredoka = localFont({
  src: [{ path: "../fonts/fredoka-latin.woff2", weight: "400 700", style: "normal" }],
  variable: "--font-display",
  display: "swap",
});
const plexAr = localFont({
  src: [
    { path: "../fonts/plex-arabic-400.woff2", weight: "400", style: "normal" },
    { path: "../fonts/plex-arabic-500.woff2", weight: "500", style: "normal" },
    { path: "../fonts/plex-arabic-600.woff2", weight: "600", style: "normal" },
    { path: "../fonts/plex-arabic-700.woff2", weight: "700", style: "normal" },
  ],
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
