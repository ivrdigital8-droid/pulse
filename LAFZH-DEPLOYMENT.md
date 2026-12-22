# IdeationPulse · Sites export

The repository includes the current dashboard, publisher comparison, creator monitoring and alert code. The scheduler and credentials are managed separately.

## Deployment

- React UI and source filters live in app/. The server entry is worker/index.ts. The dashboard, /trends/briefing/run and monitoring endpoints expect a private, authenticated deployment. Keep management routes protected.
- Use the checked-in lockfile, Node 22.13+ and the package scripts. Run npm ci, then npm run build. The Sites manifest is .openai/hosting.json. Review the target project before publishing elsewhere.
- Bind a D1 database as DB and apply drizzle/0000_steady_mandarin.sql to a new database once. See db/schema.ts.
- Set RADAR_STORE_KEY as a server secret using 32 random bytes encoded as base64. Keep the original key securely backed up for any existing encrypted state. Use the private dashboard to configure provider credentials and pair Telegram through Set up alerts. Database contents, private settings, access tokens and login sessions are excluded.
- See lib/monitor.mjs for orchestration, Telegram pairing, alert delivery and deduplication. See lib/hourly.mjs, lib/cross.mjs and lib/xtrends.mjs for hourly video checks, cross-platform signals and X trends. Run node --test tests/*.mjs for the offline tests.
- See lib/apifyTrends.mjs for Instagram and Facebook hashtag samples fetched through Apify. Connect an Apify API token in the dashboard panel. Refreshes are manual, start two paid actor runs (about $0.30 of Apify credit) and are limited to one every six hours. The hourly scan does not call Apify.

## Existing external hourly trigger

The live deployment uses a separate scheduled task. A GitHub push does not create or change that task. Keep exactly one scheduler for the deployment. The following is the equivalent hourly schedule in Asia/Karachi.

    44 * * * *

At each run, retrieve the current private Sites service access via get_site for the project in .openai/hosting.json. Check platform_live_url against the original private origin https://lafzh-pulse-pk-7291.plumcurl128.chatgpt.site before attaching credentials. Abort on a mismatch. Do not use the custom domain or follow redirects.

1. POST /monitor/scan with X-Radar set to scan and OAI-Sites-Authorization set to Bearer followed by the current Sites service token.
2. GET /monitor/status at the same origin with the same authorization. Verify the at timestamps match and check delivery. Report failed scans and Telegram delivery failures. A disconnected bot does not prevent dashboard updates.
3. Let the server handle notifications. No extra message is needed. Keep credentials in memory and out of logs, repository files and shell arguments. Paid services may consume credits.
