// Run the shared server with this app selected.
process.argv[2] = "whatsapp-assistant";
await import("../../server.mjs");
