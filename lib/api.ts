import { buildingById, type Coat, type Health, type Post } from "./data";
import { supabase } from "./supabase";

const photos = supabase.storage.from("photos");

export type Draft = {
  photo: Blob;
  buildingId: string;
  coat: Coat;
  catName: string;
  health: Health;
  fed: boolean;
  caption: string;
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
    }));
}

export async function createPost(draft: Draft) {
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

export async function deletePost(post: Post) {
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
