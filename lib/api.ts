import { buildingById, sortHealth, type ChatMessage, type Coat, type Comment, type Health, type Notice, type Post, type ReportedChat, type ReportedComment, type ReportedPost } from "./data";
import { resize } from "./resize";
import { supabase } from "./supabase";

// 사진을 두는 곳. 배포에서는 Cloudflare R2의 공개 주소(NEXT_PUBLIC_PHOTO_URL)를 쓰고, 없으면 Supabase 저장소를 쓴다.
const R2 = process.env.NEXT_PUBLIC_PHOTO_URL?.replace(/\/$/, "");
const bucket = supabase.storage.from("photos");
const photoUrls = (paths: string[]) => paths.map((path) => (R2 ? `${R2}/${path}` : bucket.getPublicUrl(path).data.publicUrl));
const thumbPath = (path: string) => path.replace(".jpg", "_s.jpg");
// 파일 이름이 겹치지 않으므로 한 번 받은 사진은 1년 동안 다시 받지 않는다.
const UPLOAD = { contentType: "image/jpeg", cacheControl: "31536000" };

/** R2의 올릴 주소 발급과 삭제를 서버(app/api/photos)에 부탁한다. */
async function photoApi(action: "upload" | "remove", paths: string[]) {
  const { data } = await supabase.auth.getSession();
  const res = await fetch("/api/photos", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token}` },
    body: JSON.stringify({ action, paths }),
  });
  if (!res.ok) throw new Error(`사진 저장소 요청 실패 (${res.status})`);
  return (await res.json()) as { urls?: string[] };
}

/** 사진 여러 장을 한 번에 올린다. 결과는 Supabase와 같은 { error } 모양이다. */
async function uploadPhotos(files: { path: string; photo: Blob }[]): Promise<{ error: unknown }[]> {
  if (!R2) return Promise.all(files.map((f) => bucket.upload(f.path, f.photo, UPLOAD)));
  try {
    // 내 파일로 적어 둔 뒤에야 올릴 주소를 받을 수 있다.
    const { error } = await supabase.from("photo_files").insert(files.map((f) => ({ path: f.path })));
    if (error) throw error;
    const { urls } = await photoApi("upload", files.map((f) => f.path));
    const sent = await Promise.all(
      files.map((f, i) => fetch(urls![i], { method: "PUT", body: f.photo, headers: { "content-type": UPLOAD.contentType, "cache-control": `max-age=${UPLOAD.cacheControl}` } })),
    );
    const failed = sent.find((r) => !r.ok);
    if (failed) throw new Error(`사진 올리기 실패 (${failed.status})`);
    return files.map(() => ({ error: null }));
  } catch (error) {
    return files.map(() => ({ error }));
  }
}

const photos = {
  upload: async (path: string, photo: Blob) => (await uploadPhotos([{ path, photo }]))[0],
  remove: async (paths: string[]): Promise<{ error: unknown }> => {
    if (!R2) return bucket.remove(paths);
    return photoApi("remove", paths).then(() => ({ error: null }), (error) => ({ error }));
  },
};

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
  healths: Health[];
  fed: boolean;
  caption: string;
  tags: string[];
  traits: string[];
  /** 전에 올라온 고양이와 같은 고양이면 그 고양이. 없으면 새 고양이가 된다. */
  catId?: string;
  author: string;
};

/** 고른 상태를 대표 상태(health)와 나머지(more_health)로 나눈다. */
function healthColumns(healths: Health[]) {
  const [health, ...more_health] = sortHealth(healths);
  return { health, more_health };
}

export async function fetchPosts(): Promise<Post[]> {
  const { data, error } = await supabase.from("feed").select("*").order("created_at", { ascending: false }).limit(500);
  if (error) throw error;
  return data
    .filter((row) => buildingById.has(row.building_id))
    .map((row) => ({
      id: row.id,
      catId: row.cat_id,
      photoPaths: row.photo_paths,
      photos: photoUrls(row.photo_paths),
      thumb: photoUrls([thumbPath(row.photo_paths[0])])[0],
      buildingId: row.building_id,
      coat: row.coat,
      catName: row.cat_name,
      health: row.health,
      healths: [row.health, ...row.more_health],
      fed: row.fed,
      caption: row.caption,
      tags: row.tags,
      traits: row.traits,
      seenToday: row.seen_today,
      seenOnSite: row.seen_on_site,
      seenByMe: row.seen_by_me,
      lastSeen: Date.parse(row.last_seen),
      createdAt: Date.parse(row.created_at),
      likes: row.likes,
      liked: row.liked,
      favorited: row.favorited,
      comments: row.comments,
      mine: row.mine,
      hidden: row.hidden,
      author: row.author,
      authorKey: row.author_key,
      authorLevel: row.author_level,
      authorAvatar: row.author_avatar && photoUrls([row.author_avatar])[0],
    }));
}

/** 글과 댓글에 표시할 내 이름. 정한 적이 없으면(saved: false) 카카오 닉네임을 제안한다. */
export async function fetchMyName() {
  const { data } = await supabase.from("profiles").select("name, avatar_path").maybeSingle();
  if (data) return { name: data.name as string, saved: true, avatar: data.avatar_path ? photoUrls([data.avatar_path])[0] : null };
  const { data: auth } = await supabase.auth.getSession();
  return { name: String(auth.session?.user.user_metadata.name ?? "").trim().slice(0, 12), saved: false, avatar: null };
}

/** 내 프로필 사진을 바꾼다. null이면 사진을 빼고 기본 그림으로 돌아간다. 이름을 정한 뒤에 쓸 수 있다. */
export async function saveMyAvatar(photo: Blob | null) {
  const mine = await supabase.from("profiles").select("user_id, avatar_path").single();
  if (mine.error) throw mine.error;
  const path = photo && `${crypto.randomUUID()}.jpg`;
  if (path) {
    const { error } = await photos.upload(path, await resize(photo, 240));
    if (error) throw error;
  }
  const { error } = await supabase.from("profiles").update({ avatar_path: path }).eq("user_id", mine.data.user_id);
  if (error) {
    if (path) await photos.remove([path]);
    throw error;
  }
  if (mine.data.avatar_path) await photos.remove([mine.data.avatar_path]);
  return path ? photoUrls([path])[0] : null;
}

export async function saveMyName(name: string) {
  const { error } = await supabase.from("profiles").upsert({ name }, { onConflict: "user_id" });
  if (error) throw error;
}

export async function createPost(draft: NewPost) {
  await saveMyName(draft.author);
  const paths = draft.photos.map(() => `${crypto.randomUUID()}.jpg`);
  const uploads = await uploadPhotos([
    ...draft.photos.map((photo, i) => ({ path: paths[i], photo })),
    { path: thumbPath(paths[0]), photo: await resize(draft.photos[0], 240) },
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
    ...healthColumns(draft.healths),
    fed: draft.fed,
    caption: draft.caption,
    tags: draft.tags,
    traits: draft.traits,
    cat_id: draft.catId ?? null,
  });
  if (error) {
    await removePhotos(paths);
    throw error;
  }
}

/** 내 글의 사진 외 내용을 고친다. */
export async function updatePost(id: string, post: Omit<NewPost, "photos" | "author">) {
  const { error } = await supabase
    .from("posts")
    .update({ building_id: post.buildingId, coat: post.coat, cat_name: post.catName, ...healthColumns(post.healths), fed: post.fed, caption: post.caption, tags: post.tags, traits: post.traits, cat_id: post.catId ?? null })
    .eq("id", id);
  if (error) throw error;
}

export async function deletePost(post: { id: string; photoPaths: string[] }) {
  const { error } = await supabase.from("posts").delete().eq("id", post.id);
  if (error) throw error;
  await removePhotos(post.photoPaths);
}

/** 내가 현장에서 본 날 수와, 오늘 현장에서 남긴 횟수. */
export async function fetchMyOnSite() {
  const { data, error } = await supabase.from("sightings").select("seen_on").eq("on_site", true);
  if (error) throw error;
  const today = new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10);
  return { days: new Set(data.map((row) => row.seen_on)).size, today: data.filter((row) => row.seen_on === today).length };
}

export async function setSeenToday(postId: string, seen: boolean, onSite = false) {
  const { error } = seen
    ? await supabase.from("sightings").insert({ post_id: postId, on_site: onSite })
    // DB와 같이 한국 시간(UTC+9)으로 오늘 날짜를 센다.
    : await supabase.from("sightings").delete().eq("post_id", postId).eq("seen_on", new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10));
  if (error && error.code !== "23505") throw error;
}

/** 내 사진과 계정을 모두 지운다. 로그인하지 않았으면 false. */
export async function deleteAccount() {
  const { data: auth } = await supabase.auth.getSession();
  if (!auth.session) return false;
  const mine = await supabase.from("posts").select("photo_paths").eq("user_id", auth.session.user.id);
  if (mine.error) throw mine.error;
  await removePhotos(mine.data.flatMap((row) => row.photo_paths));
  const chats = await supabase.from("chat_list").select("photo_path").eq("mine", true).not("photo_path", "is", null);
  if (chats.error) throw chats.error;
  await removePhotos(chats.data.map((row) => row.photo_path));
  const profile = await supabase.from("profiles").select("avatar_path").maybeSingle();
  if (profile.data?.avatar_path) await photos.remove([profile.data.avatar_path]);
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

/** 잘못 묶인 글을 묶음에서 뺀다. 글쓴이와 관리자가 할 수 있다. */
export async function unlinkPost(postId: string) {
  const { error } = await supabase.rpc("unlink_post", { target: postId });
  if (error) throw error;
}

/** 이미 올린 글을 전에 올라온 고양이와 묶는다. 글쓴이와 관리자가 할 수 있다. */
export async function linkPost(postId: string, catId: string) {
  const { error } = await supabase.rpc("link_post", { target: postId, cat: catId });
  if (error) throw error;
}

/** 관심은 고양이 단위로 저장한다. 같은 고양이로 묶인 글이 모두 관심 글이 된다. */
export async function setFavorite(catId: string, favorited: boolean) {
  const { error } = favorited
    ? await supabase.from("favorites").insert({ cat_id: catId })
    : await supabase.from("favorites").delete().eq("cat_id", catId);
  if (error) throw error;
}

/** 내가 모은 관심 사진. 가장 최근에 담은 것이 앞이다. */
export async function fetchPhotoFavorites(): Promise<{ postId: string; path: string }[]> {
  const { data, error } = await supabase.from("photo_favorites").select("post_id, path").order("created_at", { ascending: false });
  if (error) throw error;
  return data.map((row) => ({ postId: row.post_id, path: row.path }));
}

/** 관심 사진은 사진 한 장 단위로 저장한다. */
export async function setPhotoFavorite(postId: string, path: string, saved: boolean) {
  const { error } = saved
    ? await supabase.from("photo_favorites").insert({ post_id: postId, path })
    : await supabase.from("photo_favorites").delete().eq("post_id", postId).eq("path", path);
  if (error) throw error;
}

export async function fetchComments(postId: string): Promise<Comment[]> {
  const { data, error } = await supabase.from("comment_list").select("*").eq("post_id", postId).order("created_at");
  if (error) throw error;
  return data.map((row) => ({ id: row.id, body: row.body, createdAt: Date.parse(row.created_at), author: row.author, authorLevel: row.author_level, authorAvatar: row.author_avatar && photoUrls([row.author_avatar])[0], mine: row.mine, hidden: row.hidden }));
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

// 대화방. 새 메시지 알림은 실시간으로 받고, 내용은 chat_list 뷰에서 읽는다.

export const CHAT_PAGE = 50;

type ChatRow = { id: string; body: string; photo_path: string | null; created_at: string; author: string | null; mine: boolean; hidden: boolean };

const toChat = (row: ChatRow): ChatMessage => ({
  id: row.id,
  body: row.body,
  photo: row.photo_path && photoUrls([row.photo_path])[0],
  thumb: row.photo_path && photoUrls([thumbPath(row.photo_path)])[0],
  photoPath: row.photo_path,
  createdAt: Date.parse(row.created_at),
  author: row.author,
  mine: row.mine,
  hidden: row.hidden,
});

/** 최근 메시지를 오래된 것부터. before를 주면 그보다 앞선 메시지를 읽는다. */
export async function fetchChat(before?: number): Promise<ChatMessage[]> {
  let query = supabase.from("chat_list").select("*").order("created_at", { ascending: false }).limit(CHAT_PAGE);
  if (before) query = query.lt("created_at", new Date(before).toISOString());
  const { data, error } = await query;
  if (error) throw error;
  return (data as ChatRow[]).map(toChat).reverse();
}

export async function fetchChatMessage(id: string) {
  const { data, error } = await supabase.from("chat_list").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data && toChat(data as ChatRow);
}

export async function sendChat(body: string, photo?: Blob) {
  const path = photo && `${crypto.randomUUID()}.jpg`;
  if (photo && path) {
    const uploads = await uploadPhotos([
      { path, photo },
      { path: thumbPath(path), photo: await resize(photo, 480) },
    ]);
    const failed = uploads.find((u) => u.error);
    if (failed) {
      await removePhotos([path]);
      throw failed.error;
    }
  }
  const { error } = await supabase.from("chat_messages").insert({ body, photo_path: path ?? null });
  if (error) {
    if (path) await removePhotos([path]);
    throw error;
  }
}

export async function deleteChat(message: { id: string; photoPath: string | null }) {
  const { error } = await supabase.from("chat_messages").delete().eq("id", message.id);
  if (error) throw error;
  if (message.photoPath) await removePhotos([message.photoPath]);
}

export async function reportChat(messageId: string, reason: string) {
  const { error } = await supabase.from("chat_reports").insert({ message_id: messageId, reason });
  // 23505: 이미 신고한 메시지.
  if (error && error.code !== "23505") throw error;
}

/** 대화방에 메시지가 오가면 알려 준다. 연결이 (다시) 될 때마다 onConnect가 불려 놓친 메시지를 채운다. */
export function subscribeChat(handlers: { onInsert: (id: string) => void; onDelete: (id: string) => void; onConnect: () => void }) {
  const channel = supabase
    .channel("chat")
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages" }, (change) => handlers.onInsert(change.new.id))
    .on("postgres_changes", { event: "DELETE", schema: "public", table: "chat_messages" }, (change) => handlers.onDelete(change.old.id))
    .subscribe((status) => {
      if (status === "SUBSCRIBED") handlers.onConnect();
    });
  return () => {
    supabase.removeChannel(channel);
  };
}

/** 대화방에 마지막 메시지가 온 시각. 없으면 0. */
export async function fetchLatestChatTime() {
  const { data, error } = await supabase.from("chat_list").select("created_at").order("created_at", { ascending: false }).limit(1);
  if (error) throw error;
  return data[0] ? Date.parse(data[0].created_at) : 0;
}

/** 새 메시지가 온 시각을 알려 준다. 함께 탭의 새 소식 점에 쓴다. */
export function subscribeChatTimes(onMessage: (time: number) => void) {
  const channel = supabase
    .channel("chat-times")
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages" }, (change) => onMessage(Date.parse(change.new.created_at)))
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

// 공지. 누구나 읽고, 쓰기·고치기·지우기는 관리자만 된다(DB에서 확인한다).

export async function fetchNotices(): Promise<Notice[]> {
  const { data, error } = await supabase.from("notices").select("id, title, body, created_at").order("created_at", { ascending: false }).limit(100);
  if (error) throw error;
  return data.map((row) => ({ id: row.id, title: row.title, body: row.body, createdAt: Date.parse(row.created_at) }));
}

export async function saveNotice(notice: { id?: string; title: string; body: string }) {
  const { error } = notice.id
    ? await supabase.from("notices").update({ title: notice.title, body: notice.body }).eq("id", notice.id)
    : await supabase.from("notices").insert({ title: notice.title, body: notice.body });
  if (error) throw error;
}

export async function deleteNotice(id: string) {
  const { error } = await supabase.from("notices").delete().eq("id", id);
  if (error) throw error;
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
  return (data as (Omit<ReportedComment, "createdAt" | "postId"> & { created_at: string; post_id: string })[]).map(({ created_at, post_id, ...row }) => ({ ...row, postId: post_id, createdAt: Date.parse(created_at) }));
}

export async function clearCommentReports(commentId: string) {
  const { error } = await supabase.rpc("clear_comment_reports", { target: commentId });
  if (error) throw error;
}

/** 관리자용: 올라와 있는 프로필 사진 모두. */
export async function fetchProfilePhotos() {
  const { data, error } = await supabase.rpc("profile_photos");
  if (error) throw error;
  return (data as { key: string; name: string; avatar_path: string }[]).map((row) => ({ key: row.key, name: row.name, photo: photoUrls([row.avatar_path])[0] }));
}

/** 관리자용: 그 사람의 프로필 사진을 빼고 파일도 지운다. */
export async function removeAvatar(key: string) {
  const { data, error } = await supabase.rpc("remove_avatar", { target: key });
  if (error) throw error;
  if (data) await photos.remove([data as string]);
}

export async function fetchReportedChats(): Promise<ReportedChat[]> {
  const { data, error } = await supabase.rpc("reported_chats");
  if (error) throw error;
  return (data as (Omit<ReportedChat, "createdAt" | "photo" | "photoPath"> & { created_at: string; photo_path: string | null })[]).map(({ created_at, photo_path, ...row }) => ({
    ...row,
    createdAt: Date.parse(created_at),
    photo: photo_path && photoUrls([photo_path])[0],
    photoPath: photo_path,
  }));
}

export async function clearChatReports(messageId: string) {
  const { error } = await supabase.rpc("clear_chat_reports", { target: messageId });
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
