// Run the shared server with this app selected.
process.argv[2] = "price-comparison";
await import("../../server.mjs");
