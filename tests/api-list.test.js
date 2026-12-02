import test from "node:test";
import assert from "node:assert/strict";
import { getAll } from "../src/api.js";

test("Staff getAll reads the shared API data envelope and follows pagination", async () => {
  const originalFetch = globalThis.fetch;
  const urls = [];
  globalThis.fetch = async url => {
    urls.push(String(url));
    const page = new URL(String(url)).searchParams.get("page");
    const rows = page === "1" ? [{ _id: "event-1" }] : [{ _id: "event-2" }];
    return new Response(JSON.stringify({
      data: rows, pagination: { page: Number(page), pages: 2, total: 2 }
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const records = await getAll("/calendar", 1);
    assert.deepEqual(records.map(item => item._id), ["event-1", "event-2"]);
    assert.equal(urls.length, 2);
  } finally { globalThis.fetch = originalFetch; }
});
