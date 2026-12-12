# Grocery Price Comparison

Compare Pick n Pay, Checkers and Woolworths prices, find the cheaper confirmed in-stock offer and see the saving in rand and percent.

## Try it locally

Allow about 5 minutes with Node.js 22 or newer. No packages or keys are required. If you downloaded the ZIP, extract it, open the folder containing `server.mjs` and run only the final command.

```sh
git clone https://github.com/AZLabsAI/grocery-starters.git
cd grocery-starters
node server.mjs price-comparison
```

Open [the local demo](http://127.0.0.1:3000/). If you already have this repository, you can also run `node apps/price-comparison/start.mjs` from its root.

Compare a 400 g can of Koo beans. Checkers lists a lower price for members, while Pick n Pay has the lowest shelf price among stores with confirmed stock. Switch to rice to see why a lower price with unknown stock is shown separately.

The offline demo uses the Western Cape snapshot from 30 November 2026. It makes zero API requests.

## Use live prices

Configure `AZLABS_API_KEY` and the separate app password on the server. Follow the [deployment guide](../../README.md#deployment) for private local use or HTTPS hosting.

## Example monthly usage

**Starter** covers this example of **300 requests per month**. 10 live product searches a day times 30 days, one compute request per search.

Each live product comparison uses one request. [Review daily and monthly limits](../../README.md#usage) if traffic is uneven.

The app shares its [browser code](../../public/app.js) and [Node server](../../server.mjs) with the other starters. Deploy from the repository root.
