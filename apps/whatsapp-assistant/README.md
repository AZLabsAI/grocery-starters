# WhatsApp Grocery Assistant

Local chat simulator plus a signed Twilio incoming-WhatsApp webhook that answers with TwiML price comparisons.

## Try it locally

Allow about 9 minutes with Node.js 22 or newer. No packages or keys are required. If you downloaded the ZIP, extract it, open the folder containing `server.mjs` and run only the final command.

```sh
git clone https://github.com/AZLabsAI/grocery-starters.git
cd grocery-starters
node server.mjs whatsapp-assistant
```

Open [the local demo](http://127.0.0.1:3000/). If you already have this repository, you can also run `node apps/whatsapp-assistant/start.mjs` from its root.

Ask for a price in the simulator and inspect the reply before you connect a WhatsApp number. The simulator only runs in your browser. It cannot send a message.

The offline demo uses the Western Cape snapshot from 30 November 2026. It makes zero API requests.

## Use live prices

Configure `AZLABS_API_KEY` and the separate app password on the server. Follow the [deployment guide](../../README.md#deployment) for private local use or HTTPS hosting.

See the [integration steps](../../README.md#whatsapp) for this starter. External accounts, phone approval and model downloads can take longer than the local demo.

## Example monthly usage

**Starter** covers this example of **3,000 requests per month**. 100 customer product or barcode messages a day times 30 days, one request per uncached message.

Each live product comparison uses one request. [Review daily and monthly limits](../../README.md#usage) if traffic is uneven.

The app shares its [browser code](../../public/app.js) and [Node server](../../server.mjs) with the other starters. Deploy from the repository root.
