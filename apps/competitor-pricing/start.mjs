// Run the shared server with this app selected.
process.argv[2] = "competitor-pricing";
await import("../../server.mjs");
