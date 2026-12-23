import { createClient } from "@supabase/supabase-js";
import { AwsClient } from "aws4fetch";

// 사진을 Cloudflare R2에 둘 때 쓴다. R2 열쇠는 서버에만 있어서, 브라우저는 여기서
// "올릴 주소"를 받아 R2에 직접 올리고, 지울 때도 여기에 부탁한다.
// 누구 사진인지는 DB의 photo_files 표를 로그인한 사람의 권한으로 읽어 확인한다.

const NAME = /^[0-9a-f-]{36}(_s)?\.jpg$/;

export async function POST(request: Request) {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } = process.env;
  if (!R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) return Response.json({ error: "not_configured" }, { status: 501 });
  // R2_ENDPOINT, R2_REGION은 R2가 아닌 S3 호환 저장소로 시험할 때만 넣는다.
  const base = `${process.env.R2_ENDPOINT ?? `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`}/${R2_BUCKET}`;
  const r2 = new AwsClient({ accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY, service: "s3", region: process.env.R2_REGION ?? "auto" });

  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  const body = (await request.json().catch(() => null)) as { action?: unknown; paths?: unknown } | null;
  const { action, paths } = body ?? {};
  if (!token || !Array.isArray(paths) || !paths.length || paths.length > 1000 || !paths.every((p) => typeof p === "string" && NAME.test(p))) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  });
  const { data: auth } = await supabase.auth.getUser(token);
  if (!auth.user) return Response.json({ error: "unauthorized" }, { status: 401 });

  if (action === "upload") {
    // 내가 등록해 둔 파일에만 올릴 주소를 준다. 주소는 5분 동안만 쓸 수 있다.
    const mine = await supabase.from("photo_files").select("path").in("path", paths).eq("user_id", auth.user.id);
    if (mine.error || mine.data.length !== new Set(paths).size) return Response.json({ error: "forbidden" }, { status: 403 });
    const urls = await Promise.all(
      (paths as string[]).map(async (path) => (await r2.sign(new Request(`${base}/${path}?X-Amz-Expires=300`, { method: "PUT" }), { aws: { signQuery: true } })).url),
    );
    return Response.json({ urls });
  }

  if (action === "remove") {
    // 내 파일이거나 관리자일 때만 보이는 줄만 지운다. 등록되지 않은 이름은 조용히 넘어간다.
    const found = await supabase.from("photo_files").select("path").in("path", paths);
    if (found.error) return Response.json({ error: "forbidden" }, { status: 403 });
    const files = found.data.map((row) => row.path as string);
    const results = await Promise.all(files.map((path) => r2.fetch(`${base}/${path}`, { method: "DELETE" })));
    if (results.some((r) => !r.ok && r.status !== 404)) return Response.json({ error: "storage" }, { status: 502 });
    if (files.length) await supabase.from("photo_files").delete().in("path", files);
    return Response.json({ removed: files.length });
  }

  return Response.json({ error: "bad_request" }, { status: 400 });
}
