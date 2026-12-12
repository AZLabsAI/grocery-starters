// Run the shared server with this app selected.
process.argv[2] = "barcode-scanner";
await import("../../server.mjs");
