// Stop at startup, not on the first request, when settings are missing.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      await import("./server/env");
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    }
  }
}
