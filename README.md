<p>
  <a href="https://azlabs.ai/products/grocery-api">
    <img src="https://azlabs.ai/brand/cobalt/symbol-round-512.png" alt="AZ Labs" width="96" height="96" />
  </a>
</p>

# AZ Labs grocery starters

Run ten small grocery apps with one Node.js server. Each app opens with a saved South African price example. You can try the full interface without a key, package installation or API usage.

## Start here

Install Node.js 22 or newer. If you downloaded the ZIP, unzip it, open the folder that contains `server.mjs` in a terminal and run only the last command below. Git users can run all three lines.

```sh
git clone https://github.com/AZLabsAI/grocery-starters.git
cd grocery-starters
node server.mjs price-comparison
```

Open [the local app](http://127.0.0.1:3000/). Try the Koo beans comparison. A member price can beat the cheapest shelf price, but only for shoppers who qualify.

## Pick a starter

Each guide includes a launch command, a worked example and the workload behind the estimate. Setup times assume Node and Git are installed. They cover the local demo. External provider setup takes additional time.

| Starter | Built for | Setup | Requests per month | Example plan |
| --- | --- | ---: | ---: | --- |
| [Grocery Price Comparison](apps/price-comparison/) | Entrepreneurs | 5 min | 300 | Starter |
| [WhatsApp Grocery Assistant](apps/whatsapp-assistant/) | Agencies | 9 min | 3,000 | Starter |
| [Personal Grocery Budget](apps/personal-budget/) | Households | 3 min | 80 | Free |
| [Restaurant Ingredient Cost Tracker](apps/ingredient-costs/) | Restaurants and caterers | 5 min | 100 | Free |
| [Competitor Pricing Dashboard](apps/competitor-pricing/) | Independent retailers | 5 min | 600 | Starter |
| [Grocery Inflation Tracker](apps/inflation-tracker/) | Analysts and shoppers | 5 min | 100 | Free |
| [AI Meal Planner](apps/meal-planner/) | Home cooks | 7 min | 150 | Free |
| [Grocery Barcode Scanner](apps/barcode-scanner/) | Shop owners and app builders | 4 min | 450 | Starter |
| [Promotional Deal Finder](apps/deal-finder/) | Deal sites and shoppers | 4 min | 300 | Starter |
| [Price Monitoring Agent](apps/price-monitor/) | Buyers and agencies | 6 min | 1,200 | Starter |

## Usage

The starter server calls the [AZ Labs Groceries API](https://azlabs.ai/products/grocery-api) for Western Cape prices. One product comparison uses one request. Looking up a barcode also uses one request. Fetching several different products costs one request per product. Local arithmetic and filtering are free.

| Plan | Daily limit | Monthly limit |
| --- | ---: | ---: |
| Free | 50 | 250 |
| Starter | 1,000 | 25,000 |
| Pro | 6,000 | 150,000 |

The estimates assume steady traffic. Check both limits before scheduling a batch. A daily run of 20 comparisons fits the Free daily cap but uses 600 requests in 30 days. Barcode lookup works on Free within the plan's store coverage. Requesting extra barcode fields on an offer requires Pro or Enterprise.

## Deployment

1. Run one app per process. Use the repository root as the working directory and `node server.mjs <slug>` as the start command. Replace `<slug>` with a directory name from `apps/`. There is no build step.
2. For live prices, create a private `.env` file from [.env.example](.env.example). Set `AZLABS_API_KEY` from [your AZ Labs account](https://azlabs.ai/account) and a separate `GROCERY_STARTER_PASSWORD` of 12 to 200 printable ASCII characters without spaces. Set `AZLABS_PLAN` to your actual plan. Keep the file out of version control.
3. Run `node --env-file=.env server.mjs price-comparison`. Open the Live data panel and enter only the app password. Product lookups run on request. Adding a product updates an exact name and size match or adds a new option. The API key never belongs in the browser.
4. Hosted apps need HTTPS. Set production variables in the host's secret settings. The default bind address is `127.0.0.1` with port 3000. Set `HOST=0.0.0.0` inside a container or behind a trusted reverse proxy. The host can supply `PORT`. Set `TRUST_PROXY=1` only when the last proxy sets the final forwarded IP and direct access is blocked.

The sample UI is public to anyone with access to the server. The app password protects live requests and the local AI selector. For public multi-user deployments, use your own account authentication and shared rate controls. These examples keep edits in the current page. Reloading resets the demo.

The server caches lookups for ten minutes. As a safety margin, each process stops at 80% of the daily plan limit or 90% of the monthly limit. Set `LIVE_DAILY_LIMIT` and `LIVE_MONTHLY_LIMIT` to positive whole numbers within the plan to change those caps. Counters use UTC calendar dates, reset on restart and only cover that process. The API enforces the actual account limits. An upstream rate limit pauses new requests for the indicated retry period.

For a container deployment, run the following from the repository root. Choose any starter slug as the last argument. Add `--env-file .env` before the image name for live data.

```sh
docker build -t grocery-starters .
docker run --rm -p 127.0.0.1:3000:3000 grocery-starters price-comparison
```

For a keyless gallery, host just `public/` and open `index.html?app=price-comparison`. Static pages never contact the API. Camera and image scanning depend on native BarcodeDetector support. The standalone camera requires localhost or HTTPS and permission. Embedded demos use manual entry or supported image uploads.

## WhatsApp

Run `node server.mjs whatsapp-assistant` to use the browser simulator. Type `rice`, `help` or `barcode 6009522310363`. The simulator cannot send a WhatsApp message.

For a connected number, configure the server's `TWILIO_AUTH_TOKEN` and `TWILIO_WEBHOOK_URL`. Use the exact public HTTPS URL ending in `/webhooks/twilio/whatsapp`, without query parameters, credentials or a trailing slash. Configure the same URL for incoming form-encoded POST requests in Twilio. The starter checks the [Twilio signature](https://www.twilio.com/docs/usage/security) and returns TwiML. **A connected Twilio account can deliver that reply and incur charges**, including when sample prices are selected. Keep both fields unset to disable the webhook.

The webhook replies from sample data by default. Set `WHATSAPP_LIVE=1` with the API key and app password to use live prices. Incoming message text may reach AZ Labs as the product search. Sender numbers are used in memory for rate limits. Review data retention, sender permissions and provider costs before connecting customers. For production, follow Twilio's recommendation to use its maintained validation library.

## AI

The offline meal planner calculates serving counts and whole-pack shopping costs with local rules. To enable the optional AI recipe selector, run Ollama on the same host and install a model that supports JSON. Set `OLLAMA_ENABLED=1`, `OLLAMA_MODEL` to that installed model name and the separate app password. Restart with `node --env-file=.env server.mjs meal-planner`. Enter the password in the Live data panel, then choose “Ask the local AI”.

The server calls the [Ollama chat endpoint](https://docs.ollama.com/api/chat) at `http://127.0.0.1:11434`. The model chooses one recipe from a priced list. The server rejects unknown recipe IDs. The app calculates local costs and keeps the offline plan visible if the model fails. Live ingredient refreshes require an AZ Labs key. The AI selector can run with sample prices alone.

## Monitoring

Run `node cli/price-monitor.mjs --targets apps/price-monitor/targets.example.json` for a local check. Exit code 2 means a target was reached, 0 means none was reached and 1 means the run failed. The example intentionally exits 2. Use `--json` for structured output.

For live automation, save the browser's exported list as `targets.json` and schedule `node --env-file=.env cli/price-monitor.mjs --targets targets.json --live --max-requests 10` from the repository root. Increase that cap explicitly for larger lists, up to 50 distinct products. A rate-limited batch stops and prints the minimum wait when supplied. Honour that interval before the next scheduled run. The command prints an alert draft locally and has no delivery integration.

## Check a change

```sh
node scripts/check.mjs
node --test
```

## Where the sample prices came from

The [AZ Labs SA Grocery Basket Index for 30 November 2026](https://azlabs.ai/data/sa-grocery-basket-index/2026-11-30.json) is a dated Western Cape catalogue snapshot. It covers specific pricing zones. Prices, stock and offers may have changed. The demos exclude delivery and use shelf prices for estimates. Member prices and multi-buy terms need separate checks. A missing retailer does not establish that a product is unavailable.

To reproduce the samples, download the linked JSON and run `node scripts/make-samples.mjs /path/to/2026-11-30.json`. The script selects 13 products and preserves the published stock states and promotions. Illustrative barcode examples use branded products with a matching Woolworths catalogue ID. The index alone cannot verify an individual barcode at every store.

## Related projects & South Africa resources

See the [Groceries SDK](https://github.com/AZLabsAI/groceries-sdk) for more integrations. The [Next.js comparison site](https://github.com/AZLabsAI/sa-price-comparator-starter), [basket planner](https://github.com/AZLabsAI/sa-meal-planner-basket-starter) and [mobile barcode scanner](https://github.com/AZLabsAI/sa-barcode-scanner-starter) are separate starters.

- [AZ Labs Grocery Datasets](https://azlabs.ai/groceries/datasets) — downloadable basket snapshots and open datasets
- [South Africa Grocery Price API](https://azlabs.co.za/products/grocery-api/za) — live ZAR pricing across South African retailers
- [South Africa Grocery Basket Index](https://azlabs.co.za/groceries/basket-index/za) — tracked South African staple basket prices

## Licence

The [MIT licence](LICENSE) covers the source code. It excludes the catalogue data in `public/data.js`, retailer names and third-party marks. See the linked index for data provenance.
