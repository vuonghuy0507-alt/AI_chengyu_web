"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

// ==========================================
// Hàm Lưu / Bỏ lưu thành ngữ (Gộp cả 2 phiên bản)
// ==========================================
export async function toggleSaveIdiom(idiomId: string, isSaved?: boolean) {
  const supabase = await createClient();

  // Kiểm tra xem user đã đăng nhập chưa
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Nếu không truyền isSaved, tự kiểm tra trong database
  let shouldSave = !isSaved;
  if (isSaved === undefined) {
    const { data: existing } = await supabase
      .from("saved_idioms")
      .select("id")
      .eq("user_id", user.id)
      .eq("idiom_id", idiomId)
      .maybeSingle();
    shouldSave = !existing;
  }

  if (shouldSave) {
    // Nếu chưa lưu -> Thêm mới
    const { error } = await supabase
      .from("saved_idioms")
      .insert({ user_id: user.id, idiom_id: idiomId });
    if (error) throw new Error("Lỗi khi lưu: " + error.message);
  } else {
    // Nếu đã lưu -> Xóa
    const { error } = await supabase
      .from("saved_idioms")
      .delete()
      .eq("user_id", user.id)
      .eq("idiom_id", idiomId);
    if (error) throw new Error("Lỗi khi bỏ lưu: " + error.message);
  }

  // Cập nhật lại giao diện
  revalidatePath("/collection");
  revalidatePath(`/idiom/${idiomId}`);

  return shouldSave;
}

// ==========================================
// Hàm lấy chi tiết thành ngữ theo ID
// ==========================================
export async function getIdiomById(id: string) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("idioms")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("🔴 Lỗi truy vấn Database:", error);
    return null;
  }

  console.log(`🟢 Đã tìm thấy data cho ID ${id}:`, data ? "Có data" : "Không có data");
  return data;
}

// ==========================================
// Hàm tìm kiếm thành ngữ (Chữ Hán, Pinyin, Nghĩa tiếng Việt)
// ==========================================
export async function searchIdioms(query: string) {
  const supabase = await createClient();

  if (!query) return [];

  const { data, error } = await supabase
    .from("idioms")
    .select("*")
    .or(`hanzi.ilike.%${query}%,pinyin.ilike.%${query}%,meaning_vi.ilike.%${query}%`)
    .limit(20);

  if (error) {
    console.error("🔴 Lỗi tìm kiếm:", error);
    return [];
  }

  return data;
}