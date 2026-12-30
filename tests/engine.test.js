"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const engine = require("../engine.js");

for (const dialect of engine.dialects) {
  for (const mode of engine.modes) {
    test(`${dialect} mode ${mode}: example payload bypasses the mock`, () => {
      const payload = engine.getExamplePayload(dialect, mode);
      const result = engine.executeMockLogin(dialect, mode, payload, "fictional-invalid-password");
      assert.equal(result.status, "success");
      assert.equal(result.bypass, true);
      assert.equal(result.username, "demo_learner");
    });

    test(`${dialect} mode ${mode}: ordinary invalid credentials are rejected`, () => {
      const result = engine.executeMockLogin(dialect, mode, "ordinary-user", "wrong-fictional-password");
      assert.equal(result.status, "failed");
      assert.equal(result.bypass, false);
    });
  }
}

test("dialect safe-query placeholders follow the selected driver convention", () => {
  assert.match(engine.buildSafeQuery("mysql"), /username = \? AND password = \?/);
  assert.match(engine.buildSafeQuery("postgresql"), /username = \$1 AND password = \$2/);
  assert.match(engine.buildSafeQuery("mssql"), /username = @p1 AND password = @p2/);
  assert.match(engine.buildSafeQuery("sqlite"), /username = \? AND password = \?/);
});

test("very hard mode reports both mock filter rules", () => {
  const denylist = engine.executeMockLogin("sqlite", 4, "' OR 1=1 -- ", "x");
  const length = engine.executeMockLogin("sqlite", 4, "x".repeat(65), "x");
  assert.equal(denylist.status, "blocked");
  assert.match(denylist.message, /OR 1=1/);
  assert.equal(length.status, "blocked");
  assert.match(length.message, /64-character/);
});

test("a regular fictional demo login remains available without completing a bypass", () => {
  const result = engine.executeMockLogin("sqlite", 1, "demo_learner", "fictional-demo-only");
  assert.equal(result.status, "success");
  assert.equal(result.bypass, false);
});
