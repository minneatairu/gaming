'use client';

import Link from 'next/link';
import WishlistReviewPanel from '@/components/desire/WishlistReviewPanel';
import DailyDecisionsPanel from '@/components/desire/DailyDecisionsPanel';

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
          <p className="mt-2 max-w-3xl normal-case text-xs leading-6 text-gray-600 md:text-sm">
            At 6:45 PM Eastern, Venus reviews the day’s shared wishlist and approves its highest-priced Benin Bronze matches.
          </p>
        </header>

        <section className="mt-5 grid gap-2 sm:grid-cols-3" aria-label="Venus approval rules">
          <article className="border border-gray-400 bg-white/20 px-3 py-3">
            <p className="text-[9px] tracking-widest text-gray-600">WHEN</p>
            <p className="mt-2 text-sm">6:45 PM Eastern · Daily</p>
          </article>
          <article className="border border-gray-400 bg-white/20 px-3 py-3">
            <p className="text-[9px] tracking-widest text-gray-600">WHAT</p>
            <p className="mt-2 text-sm">2–3 top-priced Benin matches, if at least two qualify</p>
          </article>
          <article className="border border-gray-400 bg-white/20 px-3 py-3">
            <p className="text-[9px] tracking-widest text-gray-600">DESIGNER EXCEPTION</p>
            <p className="mt-2 normal-case text-xs leading-5">At most one designer item, only if every Benin Bronze wishlist item is below $1,500.</p>
          </article>
        </section>

        <WishlistReviewPanel />
        <DailyDecisionsPanel />
      </div>
    </main>
  );
}
