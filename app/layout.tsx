/* eslint-disable @next/next/no-page-custom-font */
// app/layout.tsx
import "./globals.css";
import "./game-button.css";
import ButtonSounds from "@/components/ButtonSounds";
import { Analytics } from "@vercel/analytics/react";

export const metadata = { title: 'Unconditionally' };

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
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Stick+No+Bills:wght@200..800&display=swap" rel="stylesheet" />
        <link rel="preconnect" href="https://use.typekit.net" crossOrigin="" />
        <link rel="stylesheet" href="https://use.typekit.net/lfo3wly.css" />
      </head>
      <body>
        <ButtonSounds />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
