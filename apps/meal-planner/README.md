# AI Meal Planner

Plan meals from priced recipes. Use the offline calculator or let a local Ollama model choose a dish from the list.

## Try it locally

Allow about 7 minutes with Git and Node.js 22 or newer installed. No packages or keys are required.

```sh
git clone https://github.com/AZLabsAI/grocery-starters.git
cd grocery-starters
node server.mjs meal-planner
```

Open [the local demo](http://127.0.0.1:3000/). If you already have this repository, you can also run `node apps/meal-planner/start.mjs` from its root.

Adjust your grocery budget to change the set of affordable recipes. The sample uses local rules. To try the optional AI selector, follow the server setup. Recipe costs always come from the catalogue.

The offline demo uses the Western Cape snapshot from 30 November 2026. It makes zero API requests.

## Use live prices

Configure `AZLABS_API_KEY` and the separate app password on the server. Follow the [deployment guide](../../README.md#deployment) for private local use or HTTPS hosting.

See the [integration steps](../../README.md#ai) for this starter. External accounts, phone approval and model downloads can take longer than the local demo.

## Example monthly usage

**Free** covers this example of **150 requests per month**. 5 ingredients refreshed daily for 30 days. Local AI selections use no AZ Labs requests

Each live product comparison uses one request. [Review daily and monthly limits](../../README.md#usage) if traffic is uneven.

The app shares its [browser code](../../public/app.js) and [Node server](../../server.mjs) with the other starters. Deploy from the repository root.
