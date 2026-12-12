import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Hedaya Global Solutions | Innovating Tomorrow\'s Digital Landscape',
  description:
    'Enterprise software engineering, AI automation, cloud architecture, and digital product development by Hedaya Global Solutions.',
  manifest: '/manifest.webmanifest',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="scroll-smooth">
      <head>
        <link rel="stylesheet" href="/styles/site.css" />
      </head>
      <body className="min-h-screen flex flex-col bg-white dark:bg-slate-950 text-slate-900 dark:text-white transition-colors duration-300">
        {children}
      </body>
    </html>
  );
}
