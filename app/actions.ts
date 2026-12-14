"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

// Hàm lấy chi tiết thành ngữ theo ID
export async function getIdiomById(id: string) {
  const supabase = await createClient();

  // Dùng maybeSingle() thay vì single() để tránh lỗi văng app khi không tìm thấy
  const { data, error } = await supabase
    .from("idioms")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("🔴 Lỗi truy vấn Database:", error);
    return null;
  }

  console.log(`🟢 Đã tìm thấy data cho ID ${id}:`, data ? "Có dữ liệu" : "Không có");
  return data;
}

// Hàm bật/tắt lưu thành ngữ vào bộ sưu tập
export async function toggleSaveIdiom(idiomId: string, isSaved: boolean) {
  const supabase = await createClient();

  // Lấy thông tin user hiện tại
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Bạn cần đăng nhập để lưu thành ngữ");
  }

  if (isSaved) {
    // Nếu đã lưu -> Xóa khỏi bộ sưu tập
    const { error } = await supabase
      .from("saved_idioms")
      .delete()
      .eq("user_id", user.id)
      .eq("idiom_id", idiomId);

    if (error) {
      throw new Error("Lỗi khi bỏ lưu: " + error.message);
    }
  } else {
    // Nếu chưa lưu -> Thêm vào bộ sưu tập
    const { error } = await supabase
      .from("saved_idioms")
      .insert({ user_id: user.id, idiom_id: idiomId });

    if (error) {
      throw new Error("Lỗi khi lưu: " + error.message);
    }
  }

  // Làm mới lại trang để cập nhật giao diện
  revalidatePath("/collection");
  revalidatePath(`/idiom/${idiomId}`);

  return !isSaved; // Trả về trạng thái mới
}
