import assert from "assert";

/** Mirror of src/lib/backup.ts safeZipPath for unit check without TS build. */
function safeZipPath(name) {
  if (typeof name !== "string") return null;
  const n = name.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!n || n.includes("\0")) return null;
  if (n.includes("..")) return null;
  if (n.startsWith("/") || /^[A-Za-z]:/.test(n)) return null;
  if (n === "manifest.json" || n === "profile.json") return n;
  if (n.startsWith("media/")) {
    const rest = n.slice("media/".length);
    if (!rest || rest.includes("..")) return null;
    return n;
  }
  return null;
}

assert.equal(safeZipPath("profile.json"), "profile.json");
assert.equal(safeZipPath("manifest.json"), "manifest.json");
assert.equal(safeZipPath("media/photo.jpg"), "media/photo.jpg");
assert.equal(safeZipPath("media/references/a.png"), "media/references/a.png");
assert.equal(safeZipPath("../etc/passwd"), null);
assert.equal(safeZipPath("/etc/passwd"), null);
assert.equal(safeZipPath("media/../../x"), null);
assert.equal(safeZipPath("media/foo/../bar"), null);
assert.equal(safeZipPath("secret.txt"), null);

console.log("ok: backup zip path sanitizer");
