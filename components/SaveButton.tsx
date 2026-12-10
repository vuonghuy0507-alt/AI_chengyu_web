'use client'

import { useState, useTransition } from 'react'
import { toggleSaveIdiom } from '@/app/actions'

export default function SaveButton({ idiomId, isSavedInitially }: { idiomId: string, isSavedInitially: boolean }) {
  const [isSaved, setIsSaved] = useState(isSavedInitially)
  const [isPending, startTransition] = useTransition()

  const handleToggle = () => {
    startTransition(async () => {
      setIsSaved(!isSaved)
      await toggleSaveIdiom(idiomId)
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
      }`}
    >
      <span>{isSaved ? '❤️ Đã lưu' : '🤍 Lưu thành ngữ'}</span>
    </button>
  )
}