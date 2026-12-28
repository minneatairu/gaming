/* eslint-disable @next/next/no-page-custom-font */
// app/layout.tsx
import "./globals.css";
import "./game-button.css";
import ButtonSounds from "@/components/ButtonSounds";

export const metadata = { title: 'The Home Leopards' };

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <script type="importmap" dangerouslySetInnerHTML={{ __html: JSON.stringify({ imports: {
          three: 'https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.module.js',
          'three/addons/': 'https://cdn.jsdelivr.net/npm/three@0.158.0/examples/jsm/',
          '@recast-navigation/core': 'https://cdn.jsdelivr.net/npm/@recast-navigation/core@0.43.0/dist/index.mjs',
          '@recast-navigation/wasm': 'https://cdn.jsdelivr.net/npm/@recast-navigation/wasm@0.43.0/dist/recast-navigation.wasm-compat.js',
          '@recast-navigation/generators': 'https://cdn.jsdelivr.net/npm/@recast-navigation/generators@0.43.0/dist/index.mjs',
        } }) }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600;700&family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400;1,600&family=Miss+Fajardose&family=Stick+No+Bills:wght@200..800&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Manufacturing+Consent&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Special+Elite&display=swap" rel="stylesheet" />
        <link rel="preconnect" href="https://use.typekit.net" crossOrigin="" />
        <link rel="stylesheet" href="https://use.typekit.net/lfo3wly.css" />
      </head>
      <body>
        <ButtonSounds />
        {children}
      </body>
    </html>
  );
}
