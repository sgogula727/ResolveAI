const fs = require("node:fs");
const read = (p) => fs.readFileSync(p, "utf8");
fs.mkdirSync("dist/server", { recursive: true });
const engine = read("dist/engine.js").split("if(typeof module")[0];
const assets = {
  "/app.js": engine + read("app.js"),
  "/passkey.js": read(
    "node_modules/@simplewebauthn/browser/dist/bundle/index.umd.min.js",
  ),
  "/style.css": read("style.css"),
};
fs.writeFileSync(
  "dist/server/index.mjs",
  "const page=" +
    JSON.stringify(read("desk.html")) +
    ";\nconst assets=" +
    JSON.stringify(assets) +
    ";\n" +
    engine +
    read("worker.mjs"),
);
