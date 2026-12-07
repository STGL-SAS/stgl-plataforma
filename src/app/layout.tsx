import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { Fraunces, Inter, JetBrains_Mono } from 'next/font/google'
import { PlatformChrome } from '@/components/layout/PlatformChrome'
import { getSessionAccess } from '@/lib/auth/access'
import { MUST_RESET_PASSWORD_COOKIE } from '@/lib/auth/password-reset-cookie'
import './globals.css'

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
})

const fraunces = Fraunces({
  variable: '--font-fraunces',
  subsets: ['latin'],
})

const jetbrains = JetBrains_Mono({
  variable: '--font-jetbrains',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: 'STGL Plataforma',
  description: 'Plataforma interna de gestión STGL',
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
    apple: [{ url: '/apple-icon.svg', type: 'image/svg+xml' }],
  },
}

export default async function RootLayout({ children }: LayoutProps<'/'>) {
  let navAccess: {
    isSuperadmin: boolean
    email: string
    negocioCodigos: string[]
    homeHref: string
  } | null = null
  try {
    const access = await getSessionAccess()
    if (access) {
      navAccess = {
        isSuperadmin: access.isSuperadmin,
        email: access.email,
        negocioCodigos: access.negocioCodigos,
        homeHref: access.homeHref,
      }
    }
  } catch {
    navAccess = null
  }

  const jar = await cookies()
  const mustResetPassword = jar.get(MUST_RESET_PASSWORD_COOKIE)?.value === '1'

  return (
    <html
      lang="es"
      className={`${inter.variable} ${fraunces.variable} ${jetbrains.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <PlatformChrome navAccess={navAccess} mustResetPassword={mustResetPassword}>
          {children}
        </PlatformChrome>
      </body>
    </html>
  )
}
