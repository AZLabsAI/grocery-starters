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

## Usage

The starter server calls the [AZ Labs Groceries API](https://azlabs.ai/products/grocery-api) for Western Cape prices. One product comparison uses one request. Looking up a barcode also uses one request. Fetching several different products costs one request per product. Local arithmetic and filtering are free.

| Plan | Daily limit | Monthly limit |
| --- | ---: | ---: |
| Free | 50 | 250 |
| Starter | 1,000 | 25,000 |
| Pro | 6,000 | 150,000 |

The estimates assume steady traffic. Check both limits before scheduling a batch. A daily run of 20 comparisons fits the Free daily cap but uses 600 requests in 30 days. Barcode lookup works on Free within the plan's store coverage. Requesting extra barcode fields on an offer requires Pro or Enterprise.

## Deployment

## WhatsApp

## AI

## Monitoring

## Check a change

```sh
node scripts/check.mjs
node --test
```

## Where the sample prices came from

The [AZ Labs SA Grocery Basket Index for 30 November 2026](https://azlabs.ai/data/sa-grocery-basket-index/2026-11-30.json) is a dated Western Cape catalogue snapshot. It covers specific pricing zones. Prices, stock and offers may have changed. The demos exclude delivery and use shelf prices for estimates. Member prices and multi-buy terms need separate checks. A missing retailer does not establish that a product is unavailable.

To reproduce the samples, download the linked JSON and run `node scripts/make-samples.mjs /path/to/2026-11-30.json`. The script selects 13 products and preserves the published stock states and promotions. Illustrative barcode examples use branded products with a matching Woolworths catalogue ID. The index alone cannot verify an individual barcode at every store.

## Related projects

See the [Groceries SDK](https://github.com/AZLabsAI/groceries-sdk) for more integrations. The [Next.js comparison site](https://github.com/AZLabsAI/sa-price-comparator-starter), [basket planner](https://github.com/AZLabsAI/sa-meal-planner-basket-starter) and [mobile barcode scanner](https://github.com/AZLabsAI/sa-barcode-scanner-starter) are separate starters.

## Licence

The [MIT licence](LICENSE) covers the source code. It excludes the catalogue data in `public/data.js`, retailer names and third-party marks. See the linked index for data provenance.
