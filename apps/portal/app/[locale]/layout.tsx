import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import tokens from '../../../../assets/brand/tokens.json';
import { content, isLocale, locales } from '../../src/content';
import { SiteFooter, SiteHeader } from '../../src/components/site-shell';
import '../globals.css';

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return {
    title: {
      default: 'OpenMedTalk — Clinical communication without barriers',
      template: '%s | OpenMedTalk',
    },
    description: content[locale].intro,
    robots: { index: false, follow: false },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const variables = Object.entries(tokens.light)
    .map(([key, value]) => `--${key}:${value}`)
    .join(';');
  const darkVariables = Object.entries(tokens.dark)
    .map(([key, value]) => `--${key}:${value}`)
    .join(';');
  return (
    <html lang={locale} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <style>{`:root{${variables};color-scheme:light}:root[data-theme="dark"]{${darkVariables};color-scheme:dark}@media(prefers-color-scheme:dark){:root:not([data-theme="light"]){${darkVariables};color-scheme:dark}}`}</style>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var theme=localStorage.getItem('openmedtalk-theme');if(['light','dark','system'].includes(theme))document.documentElement.dataset.theme=theme;}catch{}`,
          }}
        />
      </head>
      <body>
        <SiteHeader locale={locale} />
        {children}
        <SiteFooter locale={locale} />
      </body>
    </html>
  );
}
