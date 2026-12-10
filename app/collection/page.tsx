import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'

export default async function CollectionPage() {
  const supabase = await createClient()

  // 1. Kiểm tra đăng nhập
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // 2. Lấy danh sách thành ngữ đã lưu (JOIN bảng)
  const { data: savedData, error } = await supabase
    .from('saved_idioms')
    .select(`
      idiom_id,
      idioms ( id, hanzi, pinyin, meaning_vi )
    `)
    .eq('user_id', user.id)

  if (error) return <div className="p-8">Lỗi tải dữ liệu</div>

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-6">Bộ sưu tập của tôi</h1>
      
      {/* Trạng thái trống (Empty State) */}
      {savedData.length === 0 ? (
        <div className="text-center py-20 text-gray-500">
          <p className="text-xl mb-4">Bạn chưa lưu thành ngữ nào.</p>
          <Link href="/" className="text-blue-500 hover:underline">
            Quay lại trang chủ để khám phá
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {savedData.map((item: any) => {
            const idiom = item.idioms 
            if (!idiom) return null
            
            return (
              <div key={idiom.id} className="border p-4 rounded-lg shadow">
                <h2 className="text-xl font-bold">{idiom.hanzi}</h2>
                <p className="text-gray-600">{idiom.pinyin}</p>
                <p className="text-sm mt-2">{idiom.meaning_vi}</p>
                <Link href={`/idiom/${idiom.id}`} className="text-blue-500 mt-4 block">
                  Xem chi tiết
                </Link>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}