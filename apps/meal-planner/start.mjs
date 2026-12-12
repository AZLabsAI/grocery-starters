// Run the shared server with this app selected.
process.argv[2] = "meal-planner";
await import("../../server.mjs");
