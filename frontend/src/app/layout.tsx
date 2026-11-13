import type { Metadata } from 'next';
import './globals.css';
import { Navbar } from '../components/Navbar';
import { Sidebar } from '../components/Sidebar';
import { LanguageProvider } from '../lib/LanguageContext';

export const metadata: Metadata = {
  title: 'NAJDIYAH | نَجْدِيّة - المنظومة الذكية لحفظ التراث العمراني',
  description: 'AI-Powered Cultural Heritage Preservation Platform for At-Turaif District, Diriyah, Saudi Arabia (UNESCO World Heritage #1329).',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-screen bg-najdi-cream flex flex-col text-slate-800 font-sans antialiased selection:bg-najdi-gold/20">
        <LanguageProvider>
          <Navbar />
          <div className="flex flex-1 overflow-hidden">
            <Sidebar />
            <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full transition-all duration-200">
              {children}
            </main>
          </div>
        </LanguageProvider>
      </body>
    </html>
  );
}
