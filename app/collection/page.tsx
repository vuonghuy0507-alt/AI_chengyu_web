import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'

// 1. Tách phần lấy dữ liệu ra một component riêng (Async Component)
async function CollectionList() {
  const supabase = await createClient()

  // Kiểm tra đăng nhập
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Lấy danh sách thành ngữ đã lưu
  const { data: savedData, error } = await supabase
    .from('saved_idioms')
    .select(`
      idiom_id,
      idioms ( id, hanzi, pinyin, meaning_vi, hsk_level )
    `)
    .eq('user_id', user.id)

  if (error) return <div className="p-8 text-red-500">Lỗi tải dữ liệu: {error.message}</div>

  // Trạng thái trống
  if (!savedData || savedData.length === 0) {
    return (
      <div className="text-center py-20 text-gray-500">
        <p className="text-xl mb-4">Bạn chưa lưu thành ngữ nào.</p>
        <Link href="/" className="text-blue-500 hover:underline">
          Quay lại trang chủ để khám phá
        </Link>
      </div>
    )
  }

  // Hiển thị danh sách
  return (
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
  )
}

// 2. Component chính bọc trong Suspense
export default function CollectionPage() {
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-6">Bộ sưu tập của tôi</h1>
      <Suspense fallback={<p className="text-center py-10">Đang tải bộ sưu tập...</p>}>
        <CollectionList />
      </Suspense>
    </div>
  )
}