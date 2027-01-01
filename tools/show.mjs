// show.mjs: a page with every finished film of films/out/, to watch, to download and with its words to
// paste. Runs
// as the preview of a thread.
import { createServer } from "node:http";
import { pipeline } from "node:stream";
import { createReadStream, existsSync, readFileSync, readdirSync, statSync } from "node:fs";
const at = (path) => new URL(path, import.meta.url),
  KIND = { mp4: "video/mp4", png: "image/png" };
const safe = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const files = () =>
  existsSync(at("../films/out"))
    ? readdirSync(at("../films/out")).filter((f) =>
        /^[a-z0-9-]+\.(upload\.mp4|small\.mp4|cover\.png)$/.test(f),
      )
    : [];
const link = (file, words) =>
  files().includes(file)
    ? `<a href="/${file}" download="${file}">${words} (${(statSync(at(`../films/out/${file}`)).size / 1e6).toFixed(0)} MB)</a>`
    : "";
const film = (name) => {
  const sheet = existsSync(at(`../films/${name}/sheet.md`))
      ? readFileSync(at(`../films/${name}/sheet.md`), "utf8")
      : "",
    part = (word) => safe((sheet.split(`**${word}:**`)[1] ?? "").split("\n**")[0].trim());
  return `<section><video controls playsinline preload="metadata" src="/${files().includes(`${name}.small.mp4`) ? `${name}.small.mp4` : `${name}.upload.mp4`}"></video><div><h1>${name}</h1>
<p>${link(`${name}.upload.mp4`, "Download de film om te plaatsen")}</p><p>${link(`${name}.small.mp4`, "Kleine versie")}</p><p>${link(`${name}.cover.png`, "Omslag")}</p>
<h2>Titel</h2><pre>${part("Title")}</pre><h2>Beschrijving</h2><pre>${part("Description")}\n\n${part("Hashtags")}</pre><h2>Bij het plaatsen</h2><p>Zet het label voor AI aan, voor de muziek.</p><p>Link naar de code: ${part("Code") || "ontbreekt nog"}</p></div></section>`;
};
const page = () =>
  `<!doctype html><html lang="nl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Films</title><link rel="stylesheet" href="/show.css">${
    files()
      .filter((f) => f.endsWith(".upload.mp4"))
      .map((f) => film(f.split(".")[0]))
      .join("") || "<p>Nog geen film. Maak er een met tools/film.sh.</p>"
  }</html>`;
const css =
  "body{margin:0;background:#14131a;color:#eee;font:17px/1.5 system-ui}section{display:flex;flex-wrap:wrap;gap:32px;padding:24px;max-width:1000px;margin:auto}video{width:min(100%,400px);aspect-ratio:9/16;background:#000}div{flex:1 1 300px;min-width:0}a{color:#ffd27a}h2{font-size:15px;margin:24px 0 4px;color:#aaa}pre{white-space:pre-wrap;font:inherit;margin:0;background:#22202b;padding:12px;border-radius:8px}";
createServer((ask, answer) => {
  const file = ask.url.split("?")[0].slice(1),
    send = (code, head, body) =>
      answer
        .writeHead(code, {
          "content-security-policy": "default-src 'self'",
          "x-content-type-options": "nosniff",
          ...head,
        })
        .end(body);
  if (file === "") return send(200, { "content-type": "text/html; charset=utf-8" }, page());
  if (file === "show.css") return send(200, { "content-type": "text/css" }, css);
  if (!files().includes(file)) return send(404, {}, "Niet gevonden");
  // A phone plays a film only when it may ask for it in parts.
  const size = statSync(at(`../films/out/${file}`)).size,
    wish = /^bytes=(\d*)-(\d*)$/.exec(ask.headers.range ?? ""),
    whole = !wish || (!wish[1] && !wish[2]);
  const from = whole ? 0 : wish[1] ? +wish[1] : Math.max(0, size - wish[2]),
    to = whole || !wish[1] || !wish[2] ? size - 1 : Math.min(size - 1, +wish[2]);
  if (from > to) return send(416, { "content-range": `bytes */${size}` });
  answer.writeHead(whole ? 200 : 206, {
    "content-type": KIND[file.split(".").pop()],
    "content-length": to - from + 1,
    "accept-ranges": "bytes",
    "x-content-type-options": "nosniff",
    ...(whole ? {} : { "content-range": `bytes ${from}-${to}/${size}` }),
  });
  if (ask.method === "HEAD") return answer.end();
  pipeline(createReadStream(at(`../films/out/${file}`), { start: from, end: to }), answer, () => {}); // closes the file when a player lets go
}).listen(process.env.PORT ?? 4190, "127.0.0.1");
