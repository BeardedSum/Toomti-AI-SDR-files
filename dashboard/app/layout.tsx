import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { CopilotKit } from '@copilotkit/react-core';
import '@copilotkit/react-ui/styles.css';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Toomti AI SDR Dashboard',
  description: 'AI-powered sales development for Nigerian fleet operators',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <CopilotKit runtimeUrl="/api/copilotkit">
          <div className="min-h-screen bg-slate-50">
            {/* Navigation */}
            <nav className="bg-white border-b border-slate-200">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex justify-between h-16">
                  <div className="flex items-center">
                    <span className="text-xl font-bold text-primary-600">
                      Toomti AI SDR
                    </span>
                  </div>
                  <div className="flex items-center space-x-4">
                    <a
                      href="/"
                      className="text-slate-600 hover:text-slate-900 px-3 py-2"
                    >
                      Dashboard
                    </a>
                    <a
                      href="/leads"
                      className="text-slate-600 hover:text-slate-900 px-3 py-2"
                    >
                      Leads
                    </a>
                    <a
                      href="/research"
                      className="text-slate-600 hover:text-slate-900 px-3 py-2"
                    >
                      Research
                    </a>
                  </div>
                </div>
              </div>
            </nav>
            {/* Main content */}
            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
              {children}
            </main>
          </div>
        </CopilotKit>
      </body>
    </html>
  );
}
