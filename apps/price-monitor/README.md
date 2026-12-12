# Price Monitoring Agent

Set target prices, simulate checks in the browser or schedule the CLI. Drafts alerts and never sends them.

## Try it locally

Allow about 6 minutes with Node.js 22 or newer. No packages or keys are required. If you downloaded the ZIP, extract it, open the folder containing `server.mjs` and run only the final command.

```sh
git clone https://github.com/AZLabsAI/grocery-starters.git
cd grocery-starters
node server.mjs price-monitor
```

Open [the local demo](http://127.0.0.1:3000/). If you already have this repository, you can also run `node apps/price-monitor/start.mjs` from its root.

Set a target of R17 for Koo beans and check the result. Lower the target to R16 and check again. The sample compares the target with the lowest confirmed in-stock shelf price.

The offline demo uses the Western Cape snapshot from 30 November 2026. It makes zero API requests.

## Use live prices

Configure `AZLABS_API_KEY` and the separate app password on the server. Follow the [deployment guide](../../README.md#deployment) for private local use or HTTPS hosting.

See the [integration steps](../../README.md#monitoring) for this starter. External accounts, phone approval and model downloads can take longer than the local demo.

## Example monthly usage

**Starter** covers this example of **1,200 requests per month**. 40 targets checked live once a day times 30 days, one request per distinct product.

Each live product comparison uses one request. [Review daily and monthly limits](../../README.md#usage) if traffic is uneven.

The app shares its [browser code](../../public/app.js) and [Node server](../../server.mjs) with the other starters. Deploy from the repository root.

## Reading results

Each target needs an exact name, size and rand target. Only a JSON boolean `member: true` opts into a fixed member price. API results include response time, location, price source, observation and cache metadata where supplied. Partial retailer results and ambiguous matches do not generate alerts. Live checks require confirmed stock from an exact catalogue location and a non-stale cache state. Bundles and unverified conditions are excluded. Offline hits demonstrate the dated snapshot only.
