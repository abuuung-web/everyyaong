// 같은 와이파이의 휴대폰에서 개발 화면을 HTTPS로 연다. `npm run dev`를 켠 상태에서 실행: npm run phone
// 위치와 로그인은 HTTPS에서만 되므로, 개발 서버(3000)와 로컬 Supabase(54321)를 한 주소로 중계한다.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { request } from "node:http";
import { createServer } from "node:https";
import { networkInterfaces } from "node:os";

const PORT = 3443;
const ip = Object.values(networkInterfaces()).flat().find((a) => a.family === "IPv4" && !a.internal && /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(a.address))?.address;
if (!ip) throw new Error("와이파이 주소를 찾지 못했습니다.");

const key = `.certs/${ip}.key`;
const cert = `.certs/${ip}.crt`;
if (!existsSync(cert)) {
  mkdirSync(".certs", { recursive: true });
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "90", "-keyout", key, "-out", cert, "-subj", "/CN=everyyaong-dev", "-addext", `subjectAltName=IP:${ip}`], { stdio: "ignore" });
}

function target(req) {
  const toSupabase = req.url.startsWith("/supabase/");
  const port = toSupabase ? 54321 : 3000;
  const headers = { ...req.headers, host: `localhost:${port}` };
  if (headers.origin) headers.origin = "http://localhost:3000";
  if (headers.referer) headers.referer = "http://localhost:3000/";
  return { host: "localhost", port, method: req.method, path: toSupabase ? req.url.slice("/supabase".length) : req.url, headers };
}

const server = createServer({ key: readFileSync(key), cert: readFileSync(cert) }, (req, res) => {
  const upstream = request(target(req), (r) => {
    res.writeHead(r.statusCode, r.headers);
    r.pipe(res);
  });
  upstream.on("error", () => res.headersSent ? res.destroy() : res.writeHead(502, { "content-type": "text/plain; charset=utf-8" }).end("npm run dev와 npm run db가 켜져 있는지 확인해 주세요."));
  req.pipe(upstream);
});

// 코드를 고치면 휴대폰 화면도 바뀌도록 웹소켓을 중계한다.
server.on("upgrade", (req, socket, head) => {
  const upstream = request(target(req));
  upstream.on("upgrade", (r, peer, peerHead) => {
    const lines = Object.entries(r.headers).map(([k, v]) => `${k}: ${v}`);
    socket.write(`HTTP/1.1 101 Switching Protocols\r\n${lines.join("\r\n")}\r\n\r\n`);
    socket.write(peerHead);
    peer.write(head);
    peer.pipe(socket).pipe(peer);
    peer.on("error", () => socket.destroy());
  });
  upstream.on("error", () => socket.destroy());
  socket.on("error", () => upstream.destroy());
  upstream.end();
});

server.listen(PORT, ip, () => console.log(`휴대폰에서 열기: https://${ip}:${PORT}`));
