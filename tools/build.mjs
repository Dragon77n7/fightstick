// Builds the single-file game: node tools/build.mjs -> dist/index.html (works offline by double-click, and is what the server hosts)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (...p) => readFileSync(join(root, ...p), "utf8");
let three = read("vendor", "three.module.js");
const exp = three.lastIndexOf("\nexport {");
const names = three.slice(exp + "\nexport {".length, three.indexOf("};", exp));
three = `(function () {\n${three.slice(0, exp)}\nwindow.THREE = {${names}};\n})();`;
const parts = { three, sim: read("src", "sim.js"), lore: read("src", "lore.js"), book: read("src", "book.js"), room: read("src", "room.js"), render: read("src", "render.js"), client: read("src", "client.js") };
for (const [n, s] of Object.entries(parts)) if (/<\/script/i.test(s)) throw new Error(n + " contains </script");
// online server address baked into the page (for static hosts like Netlify): SC_SERVER=https://x.onrender.com npm run build
const server = (process.env.SC_SERVER || "").trim().replace(/\/+$/, "");
const scripts = `<script>window.SC_DEFAULT_SERVER = ${JSON.stringify(server)};</script>
` + Object.values(parts).map((s) => `<script>\n${s}\n</script>`).join("\n");
const html = read("src", "index.html").replace("<!--SCRIPTS-->", () => scripts);
mkdirSync(join(root, "dist"), { recursive: true });
writeFileSync(join(root, "dist", "index.html"), html);
console.log("built dist/index.html", Math.round(html.length / 1024) + " KB", server ? "server: " + server : "(server = same address as the page)");
