import type { Metadata, Viewport } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: 'bagsho | باغشو — حقائب وعطور وساعات',
  description: 'متجر bagsho السوري: حقائب نسائية ورجالية وعطور وساعات، السعر شامل التوصيل للمحافظات المشمولة بخدمة التوصيل، والدفع عند الاستلام.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/images/bagsho-logo-icon.jpg', apple: '/images/bagsho-logo-icon.jpg' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#141414' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="ar" dir="rtl"><body>{children}</body></html>;
}
