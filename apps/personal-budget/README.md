# Personal Grocery Budget

Set a budget, build an itemised list with quantities and see the remainder or overrun against confirmed in-stock prices.

## Try it locally

Allow about 3 minutes with Node.js 22 or newer. No packages or keys are required. If you downloaded the ZIP, extract it, open the folder containing `server.mjs` and run only the final command.

```sh
git clone https://github.com/AZLabsAI/grocery-starters.git
cd grocery-starters
node server.mjs personal-budget
```

Open [the local demo](http://127.0.0.1:3000/). If you already have this repository, you can also run `node apps/personal-budget/start.mjs` from its root.

Set a spending limit and change the number of packs in your shopping list. Check the remaining balance, then lower the limit until the basket goes over budget. Delivery costs are excluded.

The offline demo uses the Western Cape snapshot from 30 November 2026. It makes zero API requests.

## Use live prices

Configure `AZLABS_API_KEY` and the separate app password on the server. Follow the [deployment guide](../../README.md#deployment) for private local use or HTTPS hosting.

## Example monthly usage

**Free** covers this example of **80 requests per month**. 20 live item lookups a week times 4 weeks, one request per lookup.

For a larger workload, choose **Starter**. Checking 20 products a day for 30 days uses 600 requests. That fits Free's 50 per day but exceeds its 250 per month. Starter covers up to 1,000 daily and 25,000 monthly requests.

Each live product comparison uses one request. [Review daily and monthly limits](../../README.md#usage) if traffic is uneven.

The app shares its [browser code](../../public/app.js) and [Node server](../../server.mjs) with the other starters. Deploy from the repository root.
