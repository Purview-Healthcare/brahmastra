/* The page's content policy allows the scripts written inside index.html by their hash, not every script anyone could write into it (owner,
   30 Dec 2026, security check point 9). build.mjs stamps the hashes; the browser checks, which change the page, stamp them again. */
const crypto = require("crypto");
function stampCsp(html) {
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => "'sha256-" + crypto.createHash("sha256").update(m[1].replace(/\r\n?/g, "\n")).digest("base64") + "'");
  if (!/script-src 'self'[^;]*;/.test(html)) throw new Error("index.html has no script-src 'self' in its content policy.");
  return html.replace(/script-src 'self'[^;]*;/, () => ["script-src 'self'", ...inline, "'wasm-unsafe-eval'"].join(" ") + ";");
}
module.exports = { stampCsp };
