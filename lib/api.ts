import { buildingById, type Coat, type Health, type Post, type ReportedPost } from "./data";
import { supabase } from "./supabase";

const photos = supabase.storage.from("photos");

export type NewPost = {
  photo: Blob;
  buildingId: string;
  coat: string;
  catName: string;
  health: Health;
  fed: boolean;
  caption: string;
  author: string;
};

export async function fetchPosts(): Promise<Post[]> {
  const { data, error } = await supabase.from("feed").select("*").order("created_at", { ascending: false }).limit(500);
  if (error) throw error;
  return data
    .filter((row) => buildingById.has(row.building_id))
    .map((row) => ({
      id: row.id,
      photoPath: row.photo_path,
      photo: photos.getPublicUrl(row.photo_path).data.publicUrl,
      buildingId: row.building_id,
      coat: row.coat,
      catName: row.cat_name,
      health: row.health,
      fed: row.fed,
      caption: row.caption,
      createdAt: Date.parse(row.created_at),
      likes: row.likes,
      liked: row.liked,
      mine: row.mine,
      hidden: row.hidden,
      author: row.author,
    }));
}

/** 글에 표시할 내 이름. 정한 적이 없으면 카카오 닉네임을 제안한다. */
export async function fetchMyName() {
  const { data } = await supabase.from("profiles").select("name").maybeSingle();
  if (data) return data.name as string;
  const { data: auth } = await supabase.auth.getSession();
  return String(auth.session?.user.user_metadata.name ?? "").trim().slice(0, 12);
}

export async function createPost(draft: NewPost) {
  const named = await supabase.from("profiles").upsert({ name: draft.author }, { onConflict: "user_id" });
  if (named.error) throw named.error;
  const path = `${crypto.randomUUID()}.jpg`;
  const uploaded = await photos.upload(path, draft.photo, { contentType: "image/jpeg" });
  if (uploaded.error) throw uploaded.error;
  const { error } = await supabase.from("posts").insert({
    photo_path: path,
    building_id: draft.buildingId,
    coat: draft.coat,
    cat_name: draft.catName,
    health: draft.health,
    fed: draft.fed,
    caption: draft.caption,
  });
  if (error) {
    await photos.remove([path]);
    throw error;
  }
}

export async function deletePost(post: { id: string; photoPath: string }) {
  const { error } = await supabase.from("posts").delete().eq("id", post.id);
  if (error) throw error;
  await photos.remove([post.photoPath]);
}

export async function setLike(postId: string, liked: boolean) {
  const { error } = liked
    ? await supabase.from("likes").insert({ post_id: postId })
    : await supabase.from("likes").delete().eq("post_id", postId);
  if (error) throw error;
}

export async function reportPost(postId: string, reason: string) {
  const { error } = await supabase.from("reports").insert({ post_id: postId, reason });
  // 23505: 이미 신고한 글. 다시 눌러도 결과는 같다.
  if (error && error.code !== "23505") throw error;
}

export async function fetchCoats(): Promise<Coat[]> {
  const { data, error } = await supabase.from("coat_list").select("name, description, official, votes, voted").order("created_at");
  if (error) throw error;
  return data;
}

export async function setCoatVote(coat: string, voted: boolean) {
  const { error } = voted
    ? await supabase.from("coat_votes").insert({ coat })
    : await supabase.from("coat_votes").delete().eq("coat", coat);
  if (error) throw error;
}

export async function proposeCoat(name: string, description: string) {
  const { error } = await supabase.rpc("propose_coat", { new_name: name, new_description: description });
  if (error?.code === "23505") return "이미 있는 이름이에요. 목록에서 찾아 좋아요를 눌러 주세요.";
  if (error?.code === "P0001") return "검토를 기다리는 제안이 3개 있어요. 검토가 끝나면 다시 제안해 주세요.";
  if (error) return "제안을 보내지 못했어요. 다시 시도해 주세요.";
}

// 아래는 관리자만 쓸 수 있다. 권한은 DB에서 확인한다.

export async function fetchIsAdmin() {
  const { data } = await supabase.rpc("is_admin");
  return data === true;
}

export async function fetchReported(): Promise<ReportedPost[]> {
  const { data, error } = await supabase.rpc("reported_posts");
  if (error) throw error;
  return (data as { id: string; photo_path: string; building_id: string; cat_name: string; caption: string; created_at: string; reasons: string[]; hidden: boolean }[]).map((row) => ({
    id: row.id,
    photoPath: row.photo_path,
    photo: photos.getPublicUrl(row.photo_path).data.publicUrl,
    buildingId: row.building_id,
    catName: row.cat_name,
    caption: row.caption,
    createdAt: Date.parse(row.created_at),
    reasons: row.reasons,
    hidden: row.hidden,
  }));
}

export async function clearReports(postId: string) {
  const { error } = await supabase.rpc("clear_reports", { target: postId });
  if (error) throw error;
}

export async function reviewCoat(name: string, approve: boolean) {
  const { error } = await supabase.rpc("review_coat", { target: name, approve });
  if (error) throw error;
}

export async function signInWithKakao() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "kakao",
    options: {
      redirectTo: window.location.origin,
      // Supabase 기본값은 비즈 앱에서만 되는 이메일까지 요청하므로 닉네임만 요청하도록 덮어쓴다.
      queryParams: { scope: "profile_nickname" },
    },
  });
  if (error) throw error;
}
