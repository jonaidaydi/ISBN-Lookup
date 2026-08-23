import {access, readFile} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const required = [
  "index.html", "offline.html", "manifest.webmanifest", "service-worker.js", "server.cjs", "server.mjs",
  "assets/styles.css", "assets/app.js", "src/isbn-lookup.mjs", "static/icons/isbn-logo.svg",
  "static/icons/icon-32.png", "static/icons/icon-180.png", "static/icons/icon-192.png", "static/icons/icon-512.png",
  "README.md", "README.de.md", "LICENSE", ".env.example"
];

await Promise.all(required.map((file) => access(path.join(root, file))));
const manifest = JSON.parse(await readFile(path.join(root, "manifest.webmanifest"), "utf8"));
if (manifest.display !== "standalone" || manifest.icons.length < 2) throw new Error("PWA manifest is incomplete.");
const html = await readFile(path.join(root, "index.html"), "utf8");
if (!html.includes("isbn-logo.svg") || !html.includes("manifest.webmanifest") || !html.includes("ISBN to insight")) throw new Error("Main application page is incomplete.");
const server = await readFile(path.join(root, "server.mjs"), "utf8");
if (!server.includes("/api/isbn/:isbn") || !server.includes("lookupLimiter")) throw new Error("ISBN API or rate limit is missing.");
console.log(`Checks passed for ${required.length} required files.`);
