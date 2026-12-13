import type { Metadata, Viewport } from 'next';
import './globals.css';
const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
const site = 'https://bagsho.dpdns.org';
export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: 'bagsho | باغشو — حقائب وعطور وساعات في سوريا',
  description: 'متجر bagsho السوري: حقائب نسائية ورجالية وعطور وساعات، السعر شامل التوصيل لدمشق وريفها والشحن لباقي المحافظات المشمولة، والدفع عند الاستلام وشام كاش.',
  keywords: ['bagsho','باغشو','حقائب نسائية سوريا','عطور سوريا','ساعات رجالية','متجر سوري','الدفع عند الاستلام'],
  alternates: { canonical: '/' },
  robots: { index: true, follow: true },
  openGraph: { type: 'website', locale: 'ar_SY', url: site, siteName: 'bagsho | باغشو', title: 'bagsho | باغشو — حقائب وعطور وساعات', description: 'حقائب وعطور وساعات في سوريا، السعر شامل التوصيل لدمشق وريفها والشحن لباقي المحافظات المشمولة، والدفع عند الاستلام.', images: [{ url: '/images/bagsho-logo-square.jpg', width: 512, height: 512, alt: 'bagsho' }] },
  twitter: { card: 'summary_large_image', title: 'bagsho | باغشو', description: 'حقائب وعطور وساعات في سوريا، والدفع عند الاستلام.', images: ['/images/bagsho-logo-square.jpg'] },
  manifest: base + '/manifest.webmanifest',
  icons: { icon: base + '/images/bagsho-logo-icon.jpg', apple: base + '/images/bagsho-logo-icon.jpg' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#141414' };
const jsonLd = { '@context': 'https://schema.org', '@type': 'Store', name: 'bagsho | باغشو', url: site, logo: site + '/images/bagsho-logo-square.jpg', description: 'متجر سوري للحقائب والعطور والساعات، السعر شامل التوصيل لدمشق وريفها والشحن لباقي المحافظات المشمولة، والدفع عند الاستلام.', sameAs: ['https://www.instagram.com/abdullah_deab77','https://sahelgo.com/bagsho','https://bagsho.s.dukkan.one'], paymentAccepted: 'Cash on delivery, Sham Cash', currenciesAccepted: 'SYP' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="ar" dir="rtl"><body><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />{children}</body></html>;
}
