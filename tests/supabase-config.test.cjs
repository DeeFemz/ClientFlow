/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");

test("Supabase config requires a valid secure project URL and publishable key", async () => {
  const { getSupabaseConfig } = await import("../src/lib/supabase/config.ts");
  const previousUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const previousKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  try {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    assert.equal(getSupabaseConfig(), null);

    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://project.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "test-publishable-key";
    assert.equal(getSupabaseConfig(), null);

    process.env.NEXT_PUBLIC_SUPABASE_URL = "ftp://localhost:54321";
    assert.equal(getSupabaseConfig(), null);

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://user:password@project.supabase.co";
    assert.equal(getSupabaseConfig(), null);

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    assert.deepEqual(getSupabaseConfig(), {
      url: "https://project.supabase.co",
      publishableKey: "test-publishable-key"
    });

    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost:54321";
    assert.deepEqual(getSupabaseConfig(), {
      url: "http://localhost:54321",
      publishableKey: "test-publishable-key"
    });
  } finally {
    if (previousUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = previousKey;
  }
});
