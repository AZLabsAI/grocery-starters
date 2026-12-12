// Run the shared server with this app selected.
process.argv[2] = "ingredient-costs";
await import("../../server.mjs");
