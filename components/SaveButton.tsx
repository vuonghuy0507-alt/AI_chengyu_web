'use client'

import { useState, useTransition } from 'react'
import { toggleSaveIdiom } from '@/app/actions'

export default function SaveButton({ idiomId, isSavedInitially }: { idiomId: string, isSavedInitially: boolean }) {
  const [isSaved, setIsSaved] = useState(isSavedInitially)
  const [isPending, startTransition] = useTransition()

  const handleToggle = () => {
    startTransition(async () => {
      // Cập nhật giao diện ngay lập tức (Optimistic UI)
      setIsSaved(!isSaved)
      
      try {
        // Gọi Server Action với đầy đủ 2 tham số
        await toggleSaveIdiom(idiomId, isSaved)
      } catch (error) {
        // Nếu có lỗi, khôi phục lại trạng thái cũ
        setIsSaved(isSaved)
        console.error("Lỗi khi lưu/bỏ lưu:", error)
        alert("Có lỗi xảy ra, vui lòng thử lại!")
      }
    })
  }

  return (
    <button
      onClick={handleToggle}
      disabled={isPending}
      className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
        isSaved 
          ? 'bg-red-100 text-red-600 hover:bg-red-200' 
          : 'bg-blue-100 text-blue-600 hover:bg-blue-200'
      } ${isPending ? 'opacity-50 cursor-not-allowed' : ''}`}
    >
      <span>{isSaved ? '❤️ Đã lưu' : '🤍 Lưu thành ngữ'}</span>
    </button>
  )
}
