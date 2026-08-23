import("./server.mjs").catch((error) => {
  console.error("ISBN Lookup failed to start:", error);
  process.exitCode = 1;
});
