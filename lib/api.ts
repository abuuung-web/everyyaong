import { buildingById, type Coat, type Comment, type Health, type Post, type ReportedComment, type ReportedPost } from "./data";
import { resize } from "./resize";
import { supabase } from "./supabase";

const photos = supabase.storage.from("photos");
const photoUrls = (paths: string[]) => paths.map((path) => photos.getPublicUrl(path).data.publicUrl);
const thumbPath = (path: string) => path.replace(".jpg", "_s.jpg");
// 파일 이름이 겹치지 않으므로 한 번 받은 사진은 1년 동안 다시 받지 않는다.
const UPLOAD = { contentType: "image/jpeg", cacheControl: "31536000" };

async function removePhotos(paths: string[]) {
  const files = paths.flatMap((path) => [path, thumbPath(path)]);
  // 한 번에 지울 수 있는 개수에 맞춰 나눈다.
  for (let i = 0; i < files.length; i += 500) {
    const { error } = await photos.remove(files.slice(i, i + 500));
    if (error) throw error;
  }
}

export type NewPost = {
  photos: Blob[];
  buildingId: string;
  coat: string;
  catName: string;
  health: Health;
  fed: boolean;
  caption: string;
  tags: string[];
  author: string;
};

export async function fetchPosts(): Promise<Post[]> {
  const { data, error } = await supabase.from("feed").select("*").order("created_at", { ascending: false }).limit(500);
  if (error) throw error;
  return data
    .filter((row) => buildingById.has(row.building_id))
    .map((row) => ({
      id: row.id,
      photoPaths: row.photo_paths,
      photos: photoUrls(row.photo_paths),
      thumb: photoUrls([thumbPath(row.photo_paths[0])])[0],
      buildingId: row.building_id,
      coat: row.coat,
      catName: row.cat_name,
      health: row.health,
      fed: row.fed,
      caption: row.caption,
      tags: row.tags,
      createdAt: Date.parse(row.created_at),
      likes: row.likes,
      liked: row.liked,
      favorited: row.favorited,
      comments: row.comments,
      mine: row.mine,
      hidden: row.hidden,
      author: row.author,
    }));
}

/** 글과 댓글에 표시할 내 이름. 정한 적이 없으면(saved: false) 카카오 닉네임을 제안한다. */
export async function fetchMyName() {
  const { data } = await supabase.from("profiles").select("name").maybeSingle();
  if (data) return { name: data.name as string, saved: true };
  const { data: auth } = await supabase.auth.getSession();
  return { name: String(auth.session?.user.user_metadata.name ?? "").trim().slice(0, 12), saved: false };
}

export async function saveMyName(name: string) {
  const { error } = await supabase.from("profiles").upsert({ name }, { onConflict: "user_id" });
  if (error) throw error;
}

export async function createPost(draft: NewPost) {
  await saveMyName(draft.author);
  const paths = draft.photos.map(() => `${crypto.randomUUID()}.jpg`);
  const uploads = await Promise.all([
    ...draft.photos.map((photo, i) => photos.upload(paths[i], photo, UPLOAD)),
    photos.upload(thumbPath(paths[0]), await resize(draft.photos[0], 240), UPLOAD),
  ]);
  const failed = uploads.find((u) => u.error);
  if (failed) {
    await removePhotos(paths);
    throw failed.error;
  }
  const { error } = await supabase.from("posts").insert({
    photo_paths: paths,
    building_id: draft.buildingId,
    coat: draft.coat,
    cat_name: draft.catName,
    health: draft.health,
    fed: draft.fed,
    caption: draft.caption,
    tags: draft.tags,
  });
  if (error) {
    await removePhotos(paths);
    throw error;
  }
}

export async function deletePost(post: { id: string; photoPaths: string[] }) {
  const { error } = await supabase.from("posts").delete().eq("id", post.id);
  if (error) throw error;
  await removePhotos(post.photoPaths);
}

/** 내 사진과 계정을 모두 지운다. 로그인하지 않았으면 false. */
export async function deleteAccount() {
  const { data: auth } = await supabase.auth.getSession();
  if (!auth.session) return false;
  const mine = await supabase.from("posts").select("photo_paths").eq("user_id", auth.session.user.id);
  if (mine.error) throw mine.error;
  await removePhotos(mine.data.flatMap((row) => row.photo_paths));
  const { error } = await supabase.rpc("delete_my_account");
  if (error) throw error;
  await supabase.auth.signOut({ scope: "local" });
  return true;
}

export async function setLike(postId: string, liked: boolean) {
  const { error } = liked
    ? await supabase.from("likes").insert({ post_id: postId })
    : await supabase.from("likes").delete().eq("post_id", postId);
  if (error) throw error;
}

export async function setFavorite(postId: string, favorited: boolean) {
  const { error } = favorited
    ? await supabase.from("favorites").insert({ post_id: postId })
    : await supabase.from("favorites").delete().eq("post_id", postId);
  if (error) throw error;
}

export async function fetchComments(postId: string): Promise<Comment[]> {
  const { data, error } = await supabase.from("comment_list").select("*").eq("post_id", postId).order("created_at");
  if (error) throw error;
  return data.map((row) => ({ id: row.id, body: row.body, createdAt: Date.parse(row.created_at), author: row.author, mine: row.mine, hidden: row.hidden }));
}

export async function addComment(postId: string, body: string) {
  const { error } = await supabase.from("comments").insert({ post_id: postId, body });
  if (error) throw error;
}

export async function deleteComment(id: string) {
  const { error } = await supabase.from("comments").delete().eq("id", id);
  if (error) throw error;
}

export async function reportComment(commentId: string, reason: string) {
  const { error } = await supabase.from("comment_reports").insert({ comment_id: commentId, reason });
  // 23505: 이미 신고한 댓글.
  if (error && error.code !== "23505") throw error;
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
  return (data as { id: string; photo_paths: string[]; building_id: string; cat_name: string; caption: string; created_at: string; reasons: string[]; hidden: boolean }[]).map((row) => ({
    id: row.id,
    photoPaths: row.photo_paths,
    photos: photoUrls(row.photo_paths),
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

export async function fetchReportedComments(): Promise<ReportedComment[]> {
  const { data, error } = await supabase.rpc("reported_comments");
  if (error) throw error;
  return (data as (Omit<ReportedComment, "createdAt"> & { created_at: string })[]).map(({ created_at, ...row }) => ({ ...row, createdAt: Date.parse(created_at) }));
}

export async function clearCommentReports(commentId: string) {
  const { error } = await supabase.rpc("clear_comment_reports", { target: commentId });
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
