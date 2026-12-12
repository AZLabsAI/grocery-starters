// Run the shared server with this app selected.
process.argv[2] = "personal-budget";
await import("../../server.mjs");
