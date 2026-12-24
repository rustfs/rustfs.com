import { SITE_CONFIG } from "@/app.config";
import GetStartedToday from "@/components/business/get-started-today";
import HomeBlog from "@/components/business/home-blog";
import HomeContactCard from "@/components/business/home-contact-card";
import HomeDifferents from "@/components/business/home-differents";
import HomeFeatures from "@/components/business/home-features";
import HomeHero from "@/components/business/home-hero";
import HomeMultiClouds from "@/components/business/home-multi-clouds";
import HomeStats from "@/components/business/home-stats";
import SoftwareLogos from "@/components/business/software-logos";
import { getDockerPulls } from "@/lib/docker";
import { getGitHubMetrics } from "@/lib/github";
import type { Metadata } from "next";

const HOME_TITLE = "RustFS | High-Performance S3 Object Storage for AI & Cloud-Native Workloads";
const HOME_DESCRIPTION = "RustFS is an open-source, Apache 2.0-licensed distributed object storage system built in Rust for high-performance, S3-compatible AI and cloud-native workloads.";
const OG_IMAGE_URL = `${SITE_CONFIG.primaryDomain}${SITE_CONFIG.ogImagePath}`;

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
    types: { "text/markdown": "/index.md" },
    languages: {
      "en-US": `${SITE_CONFIG.primaryDomain}/`,
      "zh-CN": `${SITE_CONFIG.secondaryDomain}/`,
      "x-default": `${SITE_CONFIG.primaryDomain}/`,
    },
  },
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  openGraph: {
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    type: "website",
    locale: "en_US",
    url: `${SITE_CONFIG.primaryDomain}/`,
    siteName: "RustFS",
    images: [
      {
        url: OG_IMAGE_URL,
        width: 1200,
        height: 630,
        alt: "RustFS — High-Performance S3 Object Storage",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: SITE_CONFIG.twitterHandle,
    creator: SITE_CONFIG.twitterHandle,
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    images: [OG_IMAGE_URL],
  },
};

export default async function HomePage() {
  const [dockerPulls, metrics] = await Promise.all([
    getDockerPulls(),
    getGitHubMetrics(),
  ]);

  return (
    <main className="flex-1 relative">
      <div className="relative z-10">
        <HomeHero dockerPulls={dockerPulls} metrics={metrics} />
        <SoftwareLogos />
        <HomeStats />
        <HomeFeatures />
        <HomeDifferents />
        <HomeMultiClouds />
        {/* <HomeReviews /> */}
        <GetStartedToday />
        <HomeBlog />
        <HomeContactCard />
      </div>
    <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "Organization",
                "@id": `${SITE_CONFIG.primaryDomain}/#organization`,
                name: "RustFS",
                url: `${SITE_CONFIG.primaryDomain}/`,
                logo: `${SITE_CONFIG.primaryDomain}${SITE_CONFIG.logoPath}`,
                description: "RustFS is an open-source, Apache 2.0-licensed distributed object storage system built in Rust.",
                foundingDate: "2024",
                sameAs: [
                  "https://github.com/rustfs/rustfs",
                  "https://x.com/rustfsofficial",
                  SITE_CONFIG.discordUrl
                ],
                contactPoint: {
                  "@type": "ContactPoint",
                  contactType: "sales",
                  url: `${SITE_CONFIG.primaryDomain}/contact-us/`
                }
              },
              {
                "@type": "WebSite",
                "@id": `${SITE_CONFIG.primaryDomain}/#website`,
                name: "RustFS",
                url: `${SITE_CONFIG.primaryDomain}/`,
                publisher: { "@id": `${SITE_CONFIG.primaryDomain}/#organization` }
              },
              {
                "@type": "SoftwareApplication",
                "@id": `${SITE_CONFIG.primaryDomain}/#software`,
                name: "RustFS",
                applicationCategory: "DeveloperApplication",
                operatingSystem: "Linux, macOS, Windows",
                url: `${SITE_CONFIG.primaryDomain}/`,
                downloadUrl: `${SITE_CONFIG.primaryDomain}/download/`,
                license: "https://www.apache.org/licenses/LICENSE-2.0",
                description: HOME_DESCRIPTION,
                publisher: { "@id": `${SITE_CONFIG.primaryDomain}/#organization` },
                offers: {
                  "@type": "Offer",
                  price: "0",
                  priceCurrency: "USD"
                }
              }
            ]
          })
        }}
      />
    </main>
  );
}
