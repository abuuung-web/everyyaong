import { buildingById, sortHealth, type ChatMessage, type Coat, type Comment, type Health, type Notice, type Post, type ReportedChat, type ReportedComment, type ReportedPost } from "./data";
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
  healths: Health[];
  fed: boolean;
  caption: string;
  tags: string[];
  traits: string[];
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
      added: (row.added as { id: string; path: string; created_at: string; author: string | null; mine: boolean }[]).map((a) => ({
        id: a.id,
        path: a.path,
        photo: photoUrls([a.path])[0],
        createdAt: Date.parse(a.created_at),
        author: a.author,
        mine: a.mine,
      })),
      seenToday: row.seen_today,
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
    ...healthColumns(draft.healths),
    fed: draft.fed,
    caption: draft.caption,
    tags: draft.tags,
    traits: draft.traits,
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
    .update({ building_id: post.buildingId, coat: post.coat, cat_name: post.catName, ...healthColumns(post.healths), fed: post.fed, caption: post.caption, tags: post.tags, traits: post.traits })
    .eq("id", id);
  if (error) throw error;
}

export async function deletePost(post: { id: string; photoPaths: string[] }) {
  // 다른 사람이 더한 사진 파일은 글이 있는 동안에만 지울 수 있어 먼저 지운다.
  const added = await supabase.from("post_photos").select("photo_path").eq("post_id", post.id);
  if (added.error) throw added.error;
  await removePhotos(added.data.map((row) => row.photo_path));
  const { error } = await supabase.from("posts").delete().eq("id", post.id);
  if (error) throw error;
  await removePhotos(post.photoPaths);
}

/** 이미 있는 고양이 글에 사진을 더한다. 처음이면 공개 이름도 함께 정한다. */
export async function addPhotos(postId: string, added: Blob[], author?: string) {
  if (author) await saveMyName(author);
  const paths = added.map(() => `${crypto.randomUUID()}.jpg`);
  const uploads = await Promise.all(added.map((photo, i) => photos.upload(paths[i], photo, UPLOAD)));
  const failed = uploads.find((u) => u.error);
  const { error } = failed ?? (await supabase.from("post_photos").insert(paths.map((photo_path) => ({ post_id: postId, photo_path }))));
  if (error) {
    await removePhotos(paths);
    throw error;
  }
}

/** 더한 사진 한 장을 지운다. 올린 사람, 글쓴이, 관리자가 할 수 있다. */
export async function deleteAddedPhoto(photo: { id: string; path: string }) {
  await removePhotos([photo.path]);
  const { error } = await supabase.from("post_photos").delete().eq("id", photo.id);
  if (error) throw error;
}

export async function setSeenToday(postId: string, seen: boolean) {
  const { error } = seen
    ? await supabase.from("sightings").insert({ post_id: postId })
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
  // 내 글에 다른 사람이 더한 사진과, 내가 다른 글에 더한 사진.
  const added = await supabase.from("feed").select("added").eq("mine", true);
  if (added.error) throw added.error;
  const elsewhere = await supabase.from("post_photos").select("photo_path").eq("user_id", auth.session.user.id);
  if (elsewhere.error) throw elsewhere.error;
  await removePhotos([...added.data.flatMap((row) => (row.added as { path: string }[]).map((a) => a.path)), ...elsewhere.data.map((row) => row.photo_path)]);
  const chats = await supabase.from("chat_list").select("photo_path").eq("mine", true).not("photo_path", "is", null);
  if (chats.error) throw chats.error;
  await removePhotos(chats.data.map((row) => row.photo_path));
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
    const uploads = await Promise.all([
      photos.upload(path, photo, UPLOAD),
      photos.upload(thumbPath(path), await resize(photo, 480), UPLOAD),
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
  return (data as { id: string; photo_paths: string[]; added: { id: string; path: string }[]; building_id: string; cat_name: string; caption: string; created_at: string; reasons: string[]; hidden: boolean }[]).map((row) => ({
    id: row.id,
    photoPaths: row.photo_paths,
    photos: photoUrls(row.photo_paths),
    added: row.added.map((a) => ({ ...a, photo: photoUrls([a.path])[0] })),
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
