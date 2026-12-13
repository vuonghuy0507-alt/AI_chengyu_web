export async function getIdiomById(id: string) {
  const supabase = await createClient()
  
  // Dùng maybeSingle() thay vì single() để tránh lỗi văng app khi không tìm thấy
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