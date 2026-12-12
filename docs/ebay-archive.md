# Hourly eBay observations for CUPID

The scheduled workflow calls `/api/cron/ebay-archive` once an hour. The protected route searches only “Benin bronze” listings across the UK, US, German, and worldwide eBay marketplaces, including auction and fixed-price formats, then stores the regional samples in one Benin archive category. Visitors can read `/api/ebay/archive`; that endpoint reads only Supabase and never contacts eBay.

## One-time setup

1. Run `supabase/ebay_archive.sql` in the existing Supabase project's SQL editor.
2. In the Vercel project's Production environment, configure `EBAY_CLIENT_ID`, `EBAY_CLIENT_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and a new random `ARCHIVE_CRON_SECRET`. Redeploy so the new route sees these variables.
3. Add the *same* `ARCHIVE_CRON_SECRET` value as a secret in the GitHub repository's Actions settings. The workflow runs at minute 17 UTC each hour. The workflow calls `https://www.venusofbenin.world/api/cron/ebay-archive`. If the production domain changes, set the repository Actions variable `ARCHIVE_URL` to the new full endpoint URL.
4. Run the “Refresh eBay archive” workflow manually once. Verify the run succeeds and `/api/ebay/archive` contains an `observedAt` value for the Benin Bronze category.
The archive route returns the latest twelve items in each bounded sample, plus up to twelve `newlyObserved` or `askingPriceChanged` events compared with the preceding observation. The first observation has no comparison events. A newly observed result is not necessarily a newly created listing or a sale; it is simply a listing that was absent from the previous sampled results. The `itemCreationDate` field, when present, is separate. The search results are seller listings, not authentication or provenance judgments. The regional CUPIDs are assigned UK, US, Germany, and worldwide results.

The collector retains at most six hours of batches, and the reader excludes older data even if cleanup fails. Show the observation time with any displayed listing information and link to its current eBay page. Do not treat a missing item as sold. The rolling retention and timestamp are intentional because eBay requires displayed listings to stay reasonably current; confirm the intended artistic use and image display against the eBay API agreement before public launch.

The `/api/ebay/search` route limits manual Desire Index searches to Benin Bronze and Queen Idia listings. It is not called by the hourly archive reader or on opening Episode One. The CUPID scene can consume `/api/ebay/archive` when its dialogue and image bubble are integrated.
