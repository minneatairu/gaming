/* eslint-disable @next/next/no-page-custom-font */
// app/layout.tsx
import "./globals.css";
import { Analytics } from "@vercel/analytics/react";

export const metadata = { title: 'BBL: Benin Bronze Lifters' };

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <script type="importmap" dangerouslySetInnerHTML={{ __html: JSON.stringify({ imports: {
          three: 'https://unpkg.com/three@0.158.0/build/three.module.js',
          'three/addons/': 'https://unpkg.com/three@0.158.0/examples/jsm/',
          '@recast-navigation/core': 'https://unpkg.com/@recast-navigation/core@0.43.0/dist/index.mjs',
          '@recast-navigation/wasm': 'https://unpkg.com/@recast-navigation/wasm@0.43.0/dist/recast-navigation.wasm-compat.js',
          '@recast-navigation/generators': 'https://unpkg.com/@recast-navigation/generators@0.43.0/dist/index.mjs',
        } }) }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Google+Sans+Code:ital,wght@0,300..800;1,300..800&family=MuseoModerno:ital,wght@0,100..900;1,100..900&family=Pinyon+Script&family=Noto+Sans+Symbols+2&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
