# Venus daily approvals

Venus checks the shared wishlist once each day at 6 PM America/New_York time. The GitHub Actions workflow schedules both 22:00 UTC and 23:00 UTC; the endpoint checks the New York clock, so exactly one scheduled call runs at 6 PM through both daylight-saving and standard time.

## Decision rule

- Use wishlist items added on the current New York calendar day.
- Keep Benin Bronze matches that pass the archive's existing title checks and exclusions.
- Rank eligible Bronze listings by their saved wishlist USD equivalent, highest first, and approve between two and three. If fewer than two eligible items are available, make no approvals that day.
- If there is at least one Bronze wishlist item and every Bronze item is below $1,500 USD equivalent, Venus may include the single highest-priced designer item already in today's wishlist.
- No seller, stock-market, evidence-coverage, score threshold, rejection, or hold rules influence this daily approval run.
- A decision is saved to venus_daily_decisions; existing historical decisions are retained. Legacy score columns in that table are filled with zero and are not used by the new rule.

## One-time setup

The existing Supabase tables and ARCHIVE_CRON_SECRET are reused. No new secret or table is needed. Run `supabase/venus_cart.sql` before deploying this change to add `listing` and `price_usd_equivalent` to wishlist storage. New recommendations retain their complete archived listing and the USD valuation validated at save time. The migration backfills older wishlist records from the newest retained archive observation at or before their save time, without changing save timestamps or overwriting captured snapshots. Older USD items can use their native prices; non-USD items without a retained conversion remain ineligible until a valid valuation is saved. Rerun supabase/venus_daily_decisions.sql once before deployment so the existing category constraint also accepts Prada fallback decisions. The workflow invokes the protected production endpoint at /api/cron/venus-decisions. Venus reads only the saved wishlist and decision tables during approvals: archive refresh failures do not block items with saved valuations. Keep the eBay archive workflow enabled to discover new recommendations; it is not required to approve recommendations already saved.

The /wants page displays the saved approvals and the short rule summary.
