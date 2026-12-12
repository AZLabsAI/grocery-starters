# Promotional Deal Finder

Filter real promotions with their published conditions and keep member prices separate from shelf prices.

## Try it locally

Allow about 4 minutes with Node.js 22 or newer. No packages or keys are required. If you downloaded the ZIP, extract it, open the folder containing `server.mjs` and run only the final command.

```sh
git clone https://github.com/AZLabsAI/grocery-starters.git
cd grocery-starters
node server.mjs deal-finder
```

Open [the local demo](http://127.0.0.1:3000/). If you already have this repository, you can also run `node apps/deal-finder/start.mjs` from its root.

Find Koo beans and compare the shelf price with the Xtra Savings member offer. Read the promotion wording before applying it. Multi-buy offers can require more than one pack.

The offline demo uses the Western Cape snapshot from 30 November 2026. It makes zero API requests.

## Use live prices

Configure `AZLABS_API_KEY` and the separate app password on the server. Follow the [deployment guide](../../README.md#deployment) for private local use or HTTPS hosting.

## Example monthly usage

**Starter** covers this example of **300 requests per month**. 10 tracked products refreshed live once a day times 30 days, one request per product.

Each live product comparison uses one request. [Review daily and monthly limits](../../README.md#usage) if traffic is uneven.

The app shares its [browser code](../../public/app.js) and [Node server](../../server.mjs) with the other starters. Deploy from the repository root.
