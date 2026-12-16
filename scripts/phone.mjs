// 같은 와이파이의 휴대폰에서 개발 화면을 HTTPS로 연다. `npm run dev`를 켠 상태에서 실행: npm run phone
// 위치와 로그인은 HTTPS에서만 되므로, 개발 서버(3000)와 로컬 Supabase(54321)를 한 주소로 중계한다.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { createServer } from "node:https";
import { networkInterfaces } from "node:os";

const PORT = 3443;
const AUTH_PORT = 54331;
const ip = Object.values(networkInterfaces()).flat().find((a) => a.family === "IPv4" && !a.internal && /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(a.address))?.address;
if (!ip) throw new Error("와이파이 주소를 찾지 못했습니다.");

const key = `.certs/${ip}.key`;
const cert = `.certs/${ip}.crt`;
const phoneCert = ".certs/everyyaong-phone.crt";
if (!existsSync(cert) || !existsSync(phoneCert)) makeCerts();

// 휴대폰에 설치할 인증서(phoneCert)와, 그것으로 서명한 서버 인증서를 만든다.
// 서명에 쓴 열쇠는 바로 지운다. 그래야 설치한 인증서가 다른 사이트를 사칭하는 데 쓰일 수 없다.
function makeCerts() {
  mkdirSync(".certs", { recursive: true });
  const openssl = (...args) => execFileSync("openssl", args, { stdio: "ignore" });
  const caKey = ".certs/ca.key";
  const csr = ".certs/server.csr";
  const ext = ".certs/server.ext";
  try {
    openssl("req", "-x509", "-newkey", "rsa:2048", "-nodes", "-sha256", "-days", "90", "-keyout", caKey, "-out", phoneCert, "-subj", "/CN=Everyyaong Dev", "-addext", "basicConstraints=critical,CA:TRUE", "-addext", "keyUsage=critical,keyCertSign");
    openssl("req", "-newkey", "rsa:2048", "-nodes", "-keyout", key, "-out", csr, "-subj", `/CN=${ip}`);
    writeFileSync(ext, `basicConstraints=CA:FALSE\nkeyUsage=digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=IP:${ip}\n`);
    openssl("x509", "-req", "-sha256", "-days", "90", "-in", csr, "-CA", phoneCert, "-CAkey", caKey, "-set_serial", String(Date.now()), "-extfile", ext, "-out", cert);
  } finally {
    for (const file of [caKey, csr, ext]) rmSync(file, { force: true });
  }
}

// 카카오 로그인이 localhost가 아닌 휴대폰 주소로 돌아오도록, 주소만 바꾼 로그인 서버를 하나 더 띄운다.
// 같은 DB를 쓰므로 계정과 글은 그대로다. 컴퓨터에서 쓰는 로그인 서버는 건드리지 않는다.
function startPhoneAuth() {
  const name = "everyyaong_phone_auth";
  const [original] = JSON.parse(execFileSync("docker", ["inspect", "supabase_auth_everyyaong"], { encoding: "utf8" }));
  const origin = `https://${ip}:${PORT}`;
  const env = {
    ...Object.fromEntries(original.Config.Env.map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)])),
    GOTRUE_SITE_URL: origin,
    GOTRUE_URI_ALLOW_LIST: origin,
    GOTRUE_EXTERNAL_KAKAO_REDIRECT_URI: `${origin}/supabase/auth/v1/callback`,
  };
  execFileSync("docker", ["rm", "-f", name], { stdio: "ignore" });
  // 비밀값이 명령줄에 남지 않도록 이름만 넘기고 값은 환경 변수로 전달한다.
  const names = Object.keys(env).filter((key) => key !== "PATH");
  spawn("docker", ["run", "--rm", "--name", name, "--network", Object.keys(original.NetworkSettings.Networks)[0], "-p", `127.0.0.1:${AUTH_PORT}:9999`, ...names.flatMap((key) => ["-e", key]), original.Config.Image, ...(original.Config.Cmd ?? [])], {
    env: { ...env, PATH: process.env.PATH, HOME: process.env.HOME },
    stdio: "ignore",
  });
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => {
      execFileSync("docker", ["rm", "-f", name], { stdio: "ignore" });
      process.exit();
    });
  }
}
startPhoneAuth();

const ROUTES = [
  ["/supabase/auth/v1", AUTH_PORT],
  ["/supabase", 54321],
  ["", 3000],
];

function target(req) {
  const [prefix, port] = ROUTES.find(([start]) => !start || req.url.startsWith(`${start}/`));
  const headers = { ...req.headers, host: `localhost:${port}` };
  if (headers.origin) headers.origin = "http://localhost:3000";
  if (headers.referer) headers.referer = "http://localhost:3000/";
  return { host: "localhost", port, method: req.method, path: req.url.slice(prefix.length), headers };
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

server.listen(PORT, ip, () => console.log(`휴대폰에서 열기: https://${ip}:${PORT}\n처음 한 번 휴대폰에 설치할 인증서: ${phoneCert}`));
