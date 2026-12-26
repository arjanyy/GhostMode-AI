import type { Metadata } from 'next'
import './globals.css'
import { LinkInterceptGuard } from '@/components/link-intercept-guard'


export const metadata: Metadata = {
  title: 'GhostMode AI - Cybersecurity Dashboard',
  description: 'Advanced AI-powered threat detection and security analysis platform',
  generator: 'v0.app',
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans antialiased bg-background min-h-screen">
        <LinkInterceptGuard>{children}</LinkInterceptGuard>
      </body>
    </html>
  )
}
