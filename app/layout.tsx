import type { Metadata } from 'next';
import './style.css';
import { LanguageProvider } from '@/components/LanguageProvider';
import { AppShell } from '@/components/AppShell';

export const metadata: Metadata = {
  title: 'ParaKhata — Smart Digital Ledger for Local Retailers',
  description: 'Studio1 Buildathon PS-02: Digital Khata, Smart Orders, Credit Ledger, and Geniffy Customer Memory.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <LanguageProvider>
          <AppShell>{children}</AppShell>
        </LanguageProvider>
      </body>
    </html>
  );
}
