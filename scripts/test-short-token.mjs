import { createHash, randomBytes } from "crypto";
import assert from "assert";

// Mirror intended implementation for TDD signal; after Task 1 Step 3,
// replace body by importing from built code OR re-run against crypto.ts via dynamic copy.
function newToken() {
  // INTENTIONALLY WRONG until implementation: keep old hex so test fails first when
  // you temporarily point this at the real module. For standalone assert of target:
  return randomBytes(16).toString("base64url");
}

function hashToken(token, pepper = "dev") {
  return createHash("sha256").update(`${pepper}|${token}`).digest("hex");
}

const t = newToken();
assert.match(t, /^[A-Za-z0-9_-]+$/);
assert.ok(t.length >= 20 && t.length <= 24, `unexpected length ${t.length}`);
assert.notEqual(t, newToken());
assert.equal(hashToken(t).length, 64);
console.log("ok", t.length, t);