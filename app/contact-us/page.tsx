import { localizedAlternates } from "@/lib/localized-routes";
import { SITE_CONFIG } from '@/app.config'
import ContactForm from '@/components/business/contact-form'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  alternates: localizedAlternates("/contact-us/"),
  title: "Contact Us | RustFS",
  description: 'Get in touch with the RustFS team. Contact us for questions, support, or partnership opportunities.',
  openGraph: {
    title: "Contact Us | RustFS",
    description: 'Get in touch with the RustFS team. Contact us for questions, support, or partnership opportunities.',
    type: "website",
    locale: 'en_US',
    url: `${SITE_CONFIG.primaryDomain}/contact-us/`,
    images: [
      {
        url: `${SITE_CONFIG.primaryDomain}${SITE_CONFIG.ogImagePath}`,
        width: 1200,
        height: 630,
        alt: "RustFS — High-Performance S3 Object Storage",
      },
    ],
  },
}

export default function ContactUsPage() {
  return (
    <main className="flex-1 relative">
      <div className="relative z-10">
        <ContactForm />
      </div>
    </main>
  )
}
