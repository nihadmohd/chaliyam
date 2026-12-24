import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { SITE_URL, CHALIYAM_NAP } from "@/lib/constants";
import { HistoryProvider } from "@/components/providers/HistoryProvider";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { JsonLd } from "@/components/seo/JsonLd";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#0E5A68",
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Chaliyam — Hyper-Local Digital Ecosystem, Directory, Offline POS & Hub",
    template: "%s | Chaliyam",
  },
  description:
    "Explore Chaliyam, Kozhikode: 76+ verified shops, pharmacies, schools, KSRTC & Jankar boat timings, marketplace, jobs, rentals, tourism guides, communities, and an offline-first GST POS billing terminal.",
  keywords: [
    "Chaliyam",
    "Chaliyam Kozhikode",
    "Chaliyam Harbour",
    "Chaliyam Pulimuttu",
    "Chaliyam bus timings",
    "Chaliyam Jankar ferry",
    "Chaliyam shops directory",
    "Chaliyam bakery",
    "Chaliyam medical store",
    "Chaliyam jobs",
    "Chaliyam rentals",
    "Hortus Malabaricus Chaliyam",
    "Kadalundi Chaliyam",
    "Offline POS billing Kerala",
  ],
  alternates: {
    canonical: SITE_URL,
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: SITE_URL,
    siteName: "Chaliyam",
    title: "Chaliyam — Hyper-Local Digital Ecosystem",
    description:
      "Shops, pharmacies, KSRTC & Jankar timetables, rentals, jobs, marketplace, communities, tourism, and offline-first POS billing in Chaliyam, Kerala.",
    images: [{ url: "/images/chaliyam-hero.jpg", width: 1200, height: 675, alt: "Chaliyam Pulimuttu and Arabian Sea" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Chaliyam — Hyper-Local Digital Ecosystem",
    description:
      "Your digitized coastal hub for Chaliyam, Kozhikode — directory, POS, marketplace, jobs, rentals, transport & tourism.",
    images: ["/images/chaliyam-hero.jpg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  verification: {
    google: "B2KZie4JZvyTNbSQoQCTbI0_NWloo5Lm2u6vY72XwTs",
    other: {
      "msvalidate.01": "336B5ED30780159A713E319A03D13D31",
    },
  },
  icons: {
    icon: "/icon.svg",
    apple: "/images/chaliyam-logo.svg",
  },
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const orgSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: SITE_URL,
        name: "Chaliyam",
        description: "Hyper-Local Full-Stack Platform for Chaliyam, Kozhikode, Kerala",
        potentialAction: {
          "@type": "SearchAction",
          target: `${SITE_URL}/directory?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: CHALIYAM_NAP.name,
        url: SITE_URL,
        logo: `${SITE_URL}/images/chaliyam-logo.svg`,
        email: CHALIYAM_NAP.email,
        telephone: CHALIYAM_NAP.phone,
        address: {
          "@type": "PostalAddress",
          streetAddress: "Chaliyam Harbour Road, Near Yaaram Bus Stop",
          addressLocality: "Chaliyam, Kozhikode",
          addressRegion: "Kerala",
          postalCode: CHALIYAM_NAP.postalCode,
          addressCountry: "IN",
        },
      },
    ],
  };

  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${jakarta.variable} ${jetbrains.variable}`}
    >
      <body className="min-h-screen flex flex-col bg-[#F7F5F0] text-[#112329] antialiased">
        <JsonLd data={orgSchema} />
        <HistoryProvider>
          <SiteHeader />
          <main className="flex-1 w-full pb-20 md:pb-0">{children}</main>
          <SiteFooter />
        </HistoryProvider>
      </body>
    </html>
  );
}
