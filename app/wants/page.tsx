'use client';

import Link from 'next/link';
import WishlistReviewPanel from '@/components/desire/WishlistReviewPanel';

export default function WantsPage() {
  return (
    <main className="min-h-screen bg-[#eaebde] px-4 py-7 font-google-sans-code text-sm uppercase text-[rgb(55_65_81)] md:px-8 md:py-10">
      <div className="mx-auto w-full max-w-6xl">
        <nav className="mb-6">
          <Link href="/desire" className="border border-gray-400 px-3 py-2 text-xs tracking-wide hover:bg-[rgb(55_65_81)] hover:text-[#eaebde]">
            ← Desire Index
          </Link>
        </nav>

        <header className="border-b border-gray-400 pb-5">
          <p className="text-[10px] tracking-[0.18em] text-gray-600">VENUS OF BENIN · /WANTS</p>
          <h1 className="mt-2 font-google-sans-code text-3xl tracking-tight md:text-5xl">Venus Wants</h1>
        </header>

        <WishlistReviewPanel />
      </div>
    </main>
  );
}
