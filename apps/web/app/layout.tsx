import type { Metadata } from 'next';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import './globals.css';
import './editorial.css';
import './workspace-refinement.css';
import { SessionProvider } from '@/providers/session';
import { ToastProvider } from '@/components/ui';
export const metadata: Metadata = {
  title: {
    default: 'ActionHarbor — Every customer request. Resolved with control.',
    template: '%s | ActionHarbor',
  },
  description: 'Customer operations, powered by intelligence. Governed by control.',
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SessionProvider>
          <ToastProvider>{children}</ToastProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
