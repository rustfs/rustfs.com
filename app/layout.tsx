import type { Metadata } from "next";
import { ThemeProvider } from "next-themes";
import localFont from "next/font/local";

import { SITE_CONFIG, SITE_METADATA } from '@/app.config';
import AppFooter from '@/components/business/app-footer';
import AppHeader from '@/components/business/app-header';
import FixedContactButton from '@/components/business/buttons/fixed-contact-button';
import { CookieConsentProvider } from '@/components/business/cookie-consent';
import FixedLanguageBanner from '@/components/business/fixed-language-banner';
import SiteScrollMotion from '@/components/business/site-scroll-motion';
import SkipLink from '@/components/business/skip-link';
import WebMcpProvider from '@/components/business/webmcp-provider';
import BackgroundGrid from '@/components/ui/background-grid';
import "./globals.css";

const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_CONFIG.primaryDomain}/#organization`,
      name: "RustFS",
      url: `${SITE_CONFIG.primaryDomain}/`,
      logo: `${SITE_CONFIG.primaryDomain}${SITE_CONFIG.logoPath}`,
      email: "hello@rustfs.com",
      description: "RustFS is an open-source, Apache 2.0-licensed distributed object storage system built in Rust.",
      foundingDate: "2024",
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "sales",
        url: `${SITE_CONFIG.primaryDomain}/contact-us/`,
      },
      sameAs: [
        "https://github.com/rustfs/rustfs",
        "https://hub.docker.com/r/rustfs/rustfs",
        "https://trust.rustfs.com/",
        "https://docs.rustfs.com/en",
        "https://design.rustfs.com/en/agents/",
        "https://x.com/rustfsofficial",
        SITE_CONFIG.discordUrl,
      ],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_CONFIG.primaryDomain}/#website`,
      url: `${SITE_CONFIG.primaryDomain}/`,
      name: "RustFS",
      description: SITE_METADATA.description,
      publisher: { "@id": `${SITE_CONFIG.primaryDomain}/#organization` },
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_CONFIG.primaryDomain}/#software`,
      name: "RustFS",
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Linux, macOS, Windows",
      license: "https://www.apache.org/licenses/LICENSE-2.0",
      url: `${SITE_CONFIG.primaryDomain}/`,
      downloadUrl: `${SITE_CONFIG.primaryDomain}/download/`,
      softwareHelp: "https://docs.rustfs.com/en",
      description:
        "Open-source, Apache 2.0-licensed distributed object storage system built in Rust. Primary Amazon S3 API with erasure coding, self-healing, S3 over RDMA, opt-in WebDAV and FTP/FTPS gateways, optional Swift build feature, separate MCP server, S3 Tables (Preview), KV Cache Buckets (Alpha), and Hot Pool Expansion (Beta).",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
      publisher: { "@id": `${SITE_CONFIG.primaryDomain}/#organization` },
    },
  ],
};

const OG_IMAGE_URL = `${SITE_CONFIG.primaryDomain}${SITE_CONFIG.ogImagePath}`;
const OG_IMAGE = {
  url: OG_IMAGE_URL,
  width: 1200,
  height: 630,
  alt: "RustFS — High-Performance S3 Object Storage",
} as const;

const archivo = localFont({
  src: "../assets/fonts/archivo-variable.ttf",
  variable: "--font-archivo",
  weight: "100 900",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});

const geistSans = localFont({
  src: "../assets/fonts/geist-variable.ttf",
  variable: "--font-geist-sans",
  weight: "100 900",
  display: "swap",
});

const geistMono = localFont({
  src: "../assets/fonts/geist-mono-variable.ttf",
  variable: "--font-geist-mono",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  title: SITE_METADATA.title,
  description: SITE_METADATA.description,
  keywords: SITE_METADATA.keywords,
  metadataBase: new URL(SITE_CONFIG.primaryDomain),
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },
  openGraph: {
    type: "website",
    siteName: "RustFS",
    locale: "en_US",
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    site: SITE_CONFIG.twitterHandle,
    creator: SITE_CONFIG.twitterHandle,
    images: [OG_IMAGE_URL],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html suppressHydrationWarning lang="en">
      <head>
        <meta name="bingbot" content="index, follow" />
        <meta name="yandexbot" content="index, follow" />
        <meta name="baidu-site-verification" content="codeva-TTcVEynElc" />
        <link
          rel="apple-touch-icon"
          sizes="180x180"
          href="/apple-touch-icon.png"
        />
        <link
          rel="icon"
          type="image/png"
          sizes="32x32"
          href="/favicon-32x32.png"
        />
        <link
          rel="icon"
          type="image/png"
          sizes="16x16"
          href="/favicon-16x16.png"
        />
        <link rel="manifest" href="/site.webmanifest" />
        <link
          rel="describedby"
          type="text/markdown"
          href="/llms.txt"
          title="LLMs.txt Index"
        />
        <link
          rel="api-catalog"
          type="application/linkset+json"
          href="/.well-known/api-catalog"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
        />
      </head>
      <body
        className={`${archivo.variable} ${geistSans.variable} ${geistMono.variable} flex h-full flex-col overflow-x-clip antialiased`}
      >
        <CookieConsentProvider>
          <ThemeProvider enableSystem attribute="class">
            <SkipLink />
            <BackgroundGrid />
            <FixedLanguageBanner />
            <AppHeader />
            <SiteScrollMotion />
            <WebMcpProvider />
            <div
              id="main-content"
              tabIndex={-1}
              className="flex min-h-0 flex-1 flex-col outline-none"
            >
              {children}
            </div>
            <AppFooter />
            <FixedContactButton />
          </ThemeProvider>
        </CookieConsentProvider>
      </body>
    </html>
  );
}
