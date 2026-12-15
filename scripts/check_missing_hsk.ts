import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function main() {
  // 1. Đọc file HSK3.0_words.json từ package
  const hskPath = path.join(
    process.cwd(),
    'node_modules',
    '@leonsilicon',
    'hsk3.0',
    'HSK3.0_words.json'
  );
  
  const rawData = fs.readFileSync(hskPath, 'utf-8');
  const hskWords = JSON.parse(rawData);
  
  // Lọc ra những từ có độ dài 4 ký tự (thành ngữ)
  const hskChengyu = hskWords.filter((w: any) => {
    const word = typeof w === 'string' ? w : w.word || w.hanzi;
    return word && word.length === 4;
  });
  
  console.log(`📚 Tìm thấy ${hskChengyu.length} thành ngữ 4 chữ trong HSK 3.0`);
  
  // 2. Lấy tất cả hanzi đã có trong Database
  const { data: existing, error } = await supabase
    .from('idioms')
    .select('hanzi')
    .not('hsk_level', 'is', null);
  
  if (error) {
    console.error('❌ Lỗi truy vấn:', error);
    return;
  }
  
  const existingSet = new Set(existing?.map((r: any) => r.hanzi) || []);
  console.log(`✅ Đã có ${existingSet.size} thành ngữ được gán nhãn HSK`);
  
  // 3. Tìm những câu HSK 3.0 chưa có trong Database
  const missing = hskChengyu
    .map((w: any) => (typeof w === 'string' ? w : w.word || w.hanzi))
    .filter((word: string) => !existingSet.has(word));
  
  console.log(`\n⚠️ Còn thiếu ${missing.length} thành ngữ HSK 3.0 chưa có trong Database:`);
  if (missing.length > 0) {
    console.log(missing.join(', '));
  } else {
    console.log('🎉 Tuyệt vời! Không còn thiếu thành ngữ HSK 3.0 nào!');
  }
}

main().catch(console.error);