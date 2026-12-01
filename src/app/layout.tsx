import type { Metadata } from "next";
import Script from "next/script";
import { Space_Grotesk, Syne, JetBrains_Mono } from "next/font/google";
import { MotionConfig } from "framer-motion";
import { SquadProvider } from "@/shared/providers/SquadContext";
import { AuthProvider } from "@/shared/providers/AuthContext";
import { AnalyticsProvider } from "@/shared/providers/AnalyticsProvider";
import { GlobalToast } from "@/shared/components/GlobalToast";
import { JsonLd } from "@/shared/components/JsonLd";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const syne = Syne({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-syne",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "VOYAQ — Plan trips. Together.",
    template: "%s | VOYAQ",
  },
  description:
    "Collaborative group travel planner for Indian students. Budget, vote, and build itineraries as a squad.",
  keywords: ["group travel", "trip planner", "squad travel", "India travel", "student travel", "budget trip"],
  authors: [{ name: "VOYAQ" }],
  creator: "VOYAQ",
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: SITE_URL,
    siteName: "VOYAQ",
    title: "VOYAQ — Plan trips. Together.",
    description:
      "Collaborative group travel planner for Indian students. Budget, vote, and build itineraries as a squad.",
    images: [
      {
        url: `${SITE_URL}/og-image.png`,
        width: 1200,
        height: 630,
        alt: "VOYAQ — Plan trips. Together.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: "@voyaqapp",
    creator: "@voyaqapp",
    title: "VOYAQ — Plan trips. Together.",
    description:
      "Collaborative group travel planner for Indian students. Budget, vote, and build itineraries as a squad.",
    images: [`${SITE_URL}/og-image.png`],
  },
  icons: {
    icon: "/icon.svg",
    apple: "/icon-180x180.png",
  },
  manifest: "/manifest.json",
};


export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${spaceGrotesk.variable} ${syne.variable} ${jetbrainsMono.variable} antialiased`}
        suppressHydrationWarning
      >
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "Organization",
                name: "VOYAQ",
                url: SITE_URL,
                logo: `${SITE_URL}/icon.svg`,
                sameAs: ["https://twitter.com/voyaqapp"],
              },
              {
                "@type": "WebSite",
                name: "VOYAQ",
                url: SITE_URL,
                description:
                  "Collaborative group travel planner for Indian students. Budget, vote, and build itineraries as a squad.",
              },
            ],
          }}
        />
        <Script
          id="register-sw"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `if("serviceWorker"in navigator){window.addEventListener("load",()=>{navigator.serviceWorker.register("/sw.js")})}`,
          }}
        />
        <AuthProvider>
          <SquadProvider>
            <AnalyticsProvider>
              <MotionConfig reducedMotion="user">
                {children}
                <GlobalToast />
              </MotionConfig>
            </AnalyticsProvider>
          </SquadProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
