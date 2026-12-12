# Competitor Pricing Dashboard

Enter your own shelf prices and see the gap in rand and percent against Pick n Pay, Checkers and Woolworths.

## Try it locally

Allow about 5 minutes with Node.js 22 or newer. No packages or keys are required. If you downloaded the ZIP, extract it, open the folder containing `server.mjs` and run only the final command.

```sh
git clone https://github.com/AZLabsAI/grocery-starters.git
cd grocery-starters
node server.mjs competitor-pricing
```

Open [the local demo](http://127.0.0.1:3000/). If you already have this repository, you can also run `node apps/competitor-pricing/start.mjs` from its root.

Enter the shelf price you charge for Koo beans and compare it with each retailer. Change your own price to see the gap in rand and as a percentage.

The offline demo uses the Western Cape snapshot from 30 November 2026. It makes zero API requests.

## Use live prices

Configure `AZLABS_API_KEY` and the separate app password on the server. Follow the [deployment guide](../../README.md#deployment) for private local use or HTTPS hosting.

## Example monthly usage

**Starter** covers this example of **600 requests per month**. 20 products refreshed live once a day times 30 days, one request per product.

Each live product comparison uses one request. [Review daily and monthly limits](../../README.md#usage) if traffic is uneven.

The app shares its [browser code](../../public/app.js) and [Node server](../../server.mjs) with the other starters. Deploy from the repository root.
