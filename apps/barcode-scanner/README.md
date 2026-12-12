# Grocery Barcode Scanner

Type, upload or scan a barcode with the native BarcodeDetector, check the GS1 check digit and look up retailer prices.

## Try it locally

Allow about 4 minutes with Node.js 22 or newer. No packages or keys are required. If you downloaded the ZIP, extract it, open the folder containing `server.mjs` and run only the final command.

```sh
git clone https://github.com/AZLabsAI/grocery-starters.git
cd grocery-starters
node server.mjs barcode-scanner
```

Open [the local demo](http://127.0.0.1:3000/). If you already have this repository, you can also run `node apps/barcode-scanner/start.mjs` from its root.

Use 6009522310363 to try a 400 g can of Koo beans. Change its final digit to verify the check. The example links a Woolworths catalogue ID to the index product. Only a live barcode lookup verifies retailer matches.

The offline demo uses the Western Cape snapshot from 30 November 2026. It makes zero API requests.

## Use live prices

Configure `AZLABS_API_KEY` and the separate app password on the server. Follow the [deployment guide](../../README.md#deployment) for private local use or HTTPS hosting.

## Example monthly usage

**Starter** covers this example of **450 requests per month**. 15 live barcode lookups a day times 30 days, one request per lookup.

Each live barcode lookup uses one request. [Review daily and monthly limits](../../README.md#usage) if traffic is uneven.

The app shares its [browser code](../../public/app.js) and [Node server](../../server.mjs) with the other starters. Deploy from the repository root.
