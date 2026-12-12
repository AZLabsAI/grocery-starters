// Run the shared server with this app selected.
process.argv[2] = "price-monitor";
await import("../../server.mjs");
