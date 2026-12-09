import { supabase } from './supabase';

// Định nghĩa kiểu dữ liệu (Interface) cho kết quả trả về
export interface Idiom {
  id: string | number;
  word: string;
  pinyin: string;
  explanation: string;
}

export async function searchIdioms(query: string): Promise<Idiom[]> {
  // Nếu chuỗi tìm kiếm rỗng, trả về mảng rỗng luôn để tránh tải toàn bộ dữ liệu
  if (!query || query.trim() === '') {
    return [];
  }

  const searchTerm = `%${query.trim()}%`;

  // Query tới bảng 'idioms' trên Supabase
  const { data, error } = await supabase
    .from('idioms')
    .select('id, word, pinyin, explanation')
    .or(`word.ilike.${searchTerm},pinyin.ilike.${searchTerm}`);

  if (error) {
    console.error('Lỗi khi tìm kiếm thành ngữ:', error);
    return [];
  }

  return data || [];
}