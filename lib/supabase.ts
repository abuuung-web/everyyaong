import { createClient } from "@supabase/supabase-js";

// 휴대폰 확인용 주소(npm run phone)에서는 같은 주소로 중계되는 Supabase를 쓴다.
const viaPhone = process.env.NODE_ENV === "development" && window.location.protocol === "https:";

export const supabase = createClient(
  viaPhone ? `${window.location.origin}/supabase` : process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  { auth: { flowType: "pkce" } },
);
