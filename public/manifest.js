globalThis.STARTERS = [
  {
    "slug": "price-comparison",
    "title": "Grocery Price Comparison",
    "audience": "Entrepreneurs building price-comparison sites",
    "description": "Compare Pick n Pay, Checkers and Woolworths prices, find the cheaper confirmed in-stock offer and see the saving in rand and percent.",
    "plan": "Starter",
    "monthlyRequests": 300,
    "usage": "10 live product searches a day times 30 days, one compute request per search",
    "setupMinutes": 5
  },
  {
    "slug": "whatsapp-assistant",
    "title": "WhatsApp Grocery Assistant",
    "audience": "Agencies building WhatsApp assistants for clients",
    "description": "Local chat simulator plus a signed Twilio incoming-WhatsApp webhook that answers with TwiML price comparisons.",
    "plan": "Starter",
    "monthlyRequests": 3000,
    "usage": "100 customer product or barcode messages a day times 30 days, one request per uncached message",
    "setupMinutes": 9
  },
  {
    "slug": "personal-budget",
    "title": "Personal Grocery Budget",
    "audience": "Households planning a shopping budget",
    "description": "Set a budget, build an itemised list with quantities and see the remainder or overrun against confirmed in-stock prices.",
    "plan": "Free",
    "monthlyRequests": 80,
    "usage": "20 live item lookups a week times 4 weeks, one request per lookup",
    "setupMinutes": 3
  },
  {
    "slug": "ingredient-costs",
    "title": "Restaurant Ingredient Cost Tracker",
    "audience": "Restaurants and caterers costing dishes",
    "description": "Cost dishes from pack prices and pack fractions, get portion cost and set price or margin with an adjustable target.",
    "plan": "Free",
    "monthlyRequests": 100,
    "usage": "25 ingredients refreshed live once a week times 4 weeks, one request per ingredient",
    "setupMinutes": 5
  },
  {
    "slug": "competitor-pricing",
    "title": "Competitor Pricing Dashboard",
    "audience": "Independent retailers watching rival prices",
    "description": "Enter your own shelf prices and see the gap in rand and percent against Pick n Pay, Checkers and Woolworths.",
    "plan": "Starter",
    "monthlyRequests": 600,
    "usage": "20 products refreshed live once a day times 30 days, one request per product",
    "setupMinutes": 5
  },
  {
    "slug": "inflation-tracker",
    "title": "Grocery Inflation Tracker",
    "audience": "Analysts and shoppers tracking their own basket",
    "description": "Compare dated prices for the same pack at the same store to measure how your basket has changed.",
    "plan": "Free",
    "monthlyRequests": 100,
    "usage": "25 products checked live once a week times 4 weeks, one request per product",
    "setupMinutes": 5
  },
  {
    "slug": "meal-planner",
    "title": "AI Meal Planner",
    "audience": "Households and apps planning meals on a budget",
    "description": "Plan meals from priced recipes. Use the offline calculator or let a local Ollama model choose a dish from the list.",
    "plan": "Free",
    "monthlyRequests": 150,
    "usage": "5 ingredients refreshed daily for 30 days. Local AI selections use no AZ Labs requests",
    "setupMinutes": 7
  },
  {
    "slug": "barcode-scanner",
    "title": "Grocery Barcode Scanner",
    "audience": "Shop owners and app builders adding scan-to-price",
    "description": "Type, upload or scan a barcode with the native BarcodeDetector, check the GS1 check digit and look up retailer prices.",
    "plan": "Starter",
    "monthlyRequests": 450,
    "usage": "15 live barcode lookups a day times 30 days, one request per lookup",
    "setupMinutes": 4
  },
  {
    "slug": "deal-finder",
    "title": "Promotional Deal Finder",
    "audience": "Deal sites and shoppers hunting promotions",
    "description": "Filter real promotions with their published conditions and keep member prices separate from shelf prices.",
    "plan": "Starter",
    "monthlyRequests": 300,
    "usage": "10 tracked products refreshed live once a day times 30 days, one request per product",
    "setupMinutes": 4
  },
  {
    "slug": "price-monitor",
    "title": "Price Monitoring Agent",
    "audience": "Buyers and agencies watching target prices",
    "description": "Set target prices, simulate checks in the browser or schedule the CLI. Drafts alerts and never sends them.",
    "plan": "Starter",
    "monthlyRequests": 1200,
    "usage": "40 targets checked live once a day times 30 days, one request per distinct product",
    "setupMinutes": 6
  }
];
