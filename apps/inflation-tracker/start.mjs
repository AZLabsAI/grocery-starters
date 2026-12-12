// Run the shared server with this app selected.
process.argv[2] = "inflation-tracker";
await import("../../server.mjs");
