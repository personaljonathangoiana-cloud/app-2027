import type { Metadata, Viewport } from "next";
import { Inter, Montserrat, Great_Vibes, Lora } from "next/font/google";
import "./globals.css";
import ServiceWorkerRegister from "@/components/sw-register";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const montserrat = Montserrat({ subsets: ["latin"], weight: ["300", "600", "700", "800", "900"], variable: "--font-montserrat", display: "swap" });
const lora = Lora({ subsets: ["latin"], weight: ["700"], variable: "--font-serif", display: "swap" });
const script = Great_Vibes({ subsets: ["latin"], weight: "400", variable: "--font-script", display: "swap" });

export const metadata: Metadata = {
  title: { default: process.env.NEXT_PUBLIC_APP_NAME || "JG PERFORMANCE", template: "%s | JG PERFORMANCE" },
  description: "Treinos, agenda e acompanhamento personalizado.",
  manifest: "/manifest.webmanifest",
  applicationName: "JG PERFORMANCE",
  appleWebApp: { capable: true, title: "JG PERFORMANCE", statusBarStyle: "black-translucent" },
  icons: {
    icon: [{ url: "/icons/icon-192-v2.png", sizes: "192x192", type: "image/png" }, { url: "/icons/icon-512-v2.png", sizes: "512x512", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon-v2.png", sizes: "180x180" }]
  },
  formatDetection: { telephone: false },
  robots: { index: false, follow: false }
};
export const viewport: Viewport = { themeColor: "#070707", width: "device-width", initialScale: 1, viewportFit: "cover", interactiveWidget: "resizes-content" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${montserrat.variable} ${script.variable} ${lora.variable}`}>
      <body className="font-sans antialiased">
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
