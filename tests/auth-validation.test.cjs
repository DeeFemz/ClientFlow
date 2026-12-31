/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");

test("password confirmation requires an exact match", async () => {
  const { passwordsMatch } = await import("../src/lib/auth-validation.ts");
  assert.equal(passwordsMatch("correct horse battery", "correct horse battery"), true);
  assert.equal(passwordsMatch("correct horse battery", "correct horse batteries"), false);
  assert.equal(passwordsMatch("password", "password "), false);
});

test("post-auth redirects stay on the application origin", async () => {
  const { safeRedirectPath } = await import("../src/lib/auth-validation.ts");
  assert.equal(safeRedirectPath("/workspace/projects?record=123"), "/workspace/projects?record=123");
  assert.equal(safeRedirectPath("https://example.com/steal", "/dashboard"), "/dashboard");
  assert.equal(safeRedirectPath("//example.com/steal", "/dashboard"), "/dashboard");
  assert.equal(safeRedirectPath("/login?next=/dashboard", "/dashboard"), "/dashboard");
});
