# Grocery Inflation Tracker

Compare dated prices for the same pack at the same store to measure how your basket has changed.

## Try it locally

Allow about 5 minutes with Node.js 22 or newer. No packages or keys are required. If you downloaded the ZIP, extract it, open the folder containing `server.mjs` and run only the final command.

```sh
git clone https://github.com/AZLabsAI/grocery-starters.git
cd grocery-starters
node server.mjs inflation-tracker
```

Open [the local demo](http://127.0.0.1:3000/). If you already have this repository, you can also run `node apps/inflation-tracker/start.mjs` from its root.

Use a previous receipt for the same product, pack and store as your baseline. Compare it with the dated sample or with a live observation. The percentage applies to your item over that interval. It does not measure national inflation.

The offline demo uses the Western Cape snapshot from 30 November 2026. It makes zero API requests.

## Use live prices

Configure `AZLABS_API_KEY` and the separate app password on the server. Follow the [deployment guide](../../README.md#deployment) for private local use or HTTPS hosting.

## Example monthly usage

**Free** covers this example of **100 requests per month**. 25 products checked live once a week times 4 weeks, one request per product.

For a larger workload, choose **Starter**. Checking 20 products a day for 30 days uses 600 requests. That fits Free's 50 per day but exceeds its 250 per month. Starter covers up to 1,000 daily and 25,000 monthly requests.

Each live product comparison uses one request. [Review daily and monthly limits](../../README.md#usage) if traffic is uneven.

The app shares its [browser code](../../public/app.js) and [Node server](../../server.mjs) with the other starters. Deploy from the repository root.
