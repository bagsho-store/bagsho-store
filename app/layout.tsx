import type { Metadata, Viewport } from 'next';
import './globals.css';
const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
export const metadata: Metadata = {
  title: 'bagsho | باغشو — حقائب وعطور وساعات',
  description: 'متجر bagsho السوري: حقائب نسائية ورجالية وعطور وساعات، السعر شامل التوصيل للمحافظات المشمولة بخدمة التوصيل، والدفع عند الاستلام.',
  manifest: base + '/manifest.webmanifest',
  icons: { icon: base + '/images/bagsho-logo-icon.jpg', apple: base + '/images/bagsho-logo-icon.jpg' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#141414' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="ar" dir="rtl"><body>{children}</body></html>;
}
