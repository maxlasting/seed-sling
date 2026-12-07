import type { Viewport } from 'next';
import './globals.css';

export const viewport: Viewport = { viewportFit: 'cover' };

export default function RootLayout({ children }: LayoutProps<'/'>) {
  // Browser tools can inject attributes on the document root before hydration.
  return <html lang="zh-CN" suppressHydrationWarning><body>{children}</body></html>;
}
