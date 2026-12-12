// Run the shared server with this app selected.
process.argv[2] = "deal-finder";
await import("../../server.mjs");
