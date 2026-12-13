'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

// ==========================================
// Hàm Lưu / Bỏ lưu thành ngữ
// ==========================================
export async function toggleSaveIdiom(idiomId: string) {
  const supabase = await createClient()

  // Kiểm tra xem user đã đăng nhập chưa
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Kiểm tra xem đã lưu chưa
  const { data: existing } = await supabase
    .from('saved_idioms')
    .select('id')
    .eq('user_id', user.id)
    .eq('idiom_id', idiomId)
    .single()

  if (existing) {
    // Nếu có rồi thì Xóa (Bỏ lưu)
    await supabase.from('saved_idioms').delete().eq('id', existing.id)
  } else {
    // Nếu chưa có thì Thêm mới (Lưu)
    await supabase.from('saved_idioms').insert({ user_id: user.id, idiom_id: idiomId })
  }

  // Cập nhật lại giao diện
  revalidatePath('/collection')
  revalidatePath(`/idiom/${idiomId}`)
}

// ==========================================
// Hàm lấy chi tiết thành ngữ theo ID
// ==========================================
export async function getIdiomById(id: string) {
  const supabase = await createClient()
  
  // Dùng maybeSingle() thay vì single() để tránh văng lỗi khi không tìm thấy
  const { data, error } = await supabase
    .from('idioms')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (error) {
    console.error("🔴 Lỗi truy vấn Database:", error)
    return null
  }
  
  console.log(`🟢 Đã tìm thấy data cho ID ${id}:`, data ? "Có data" : "Không có data")
  return data
}

// ==========================================
// Hàm tìm kiếm thành ngữ (Chữ Hán, Pinyin, Nghĩa tiếng Việt)
// ==========================================
export async function searchIdioms(query: string) {
  const supabase = await createClient()
  
  if (!query) return []

  // Dùng ilike để tìm kiếm không phân biệt hoa thường, tìm gần đúng
  const { data, error } = await supabase
    .from('idioms')
    .select('*')
    .or(`hanzi.ilike.%${query}%,pinyin.ilike.%${query}%,meaning_vi.ilike.%${query}%`)
    .limit(20) // Giới hạn 20 kết quả để web không bị lag

  if (error) {
    console.error('🔴 Lỗi tìm kiếm:', error)
    return []
  }

  return data
}