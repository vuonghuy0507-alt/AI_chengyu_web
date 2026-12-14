import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Thiếu biến môi trường SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY');
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false }
});

const FILE_PATH = path.join(process.cwd(), 'data', 'big_idioms.json');
const TABLE_NAME = 'idioms';
const CONFLICT_COLUMN = 'hanzi';

function toRecord(item: any) {
  // Xử lý cột example: nếu là "无" hoặc rỗng thì để null
  let exampleHanzi = item.example;
  if (!exampleHanzi || exampleHanzi === '无' || exampleHanzi.trim() === '') {
    exampleHanzi = null;
  }

  return {
    hanzi: item.word,
    pinyin: item.pinyin,
    meaning_cn: item.explanation,
    origin: item.derivation === '无' ? null : item.derivation,
    example_hanzi: exampleHanzi,
    // Các cột còn lại để null (vì file gốc không có)
    hsk_level: null,
    meaning_vi: null,
    char_breakdown: null,
    story_cn: null,
    story_vi: null,
    example_vi: null,
    synonyms: null,
    antonyms: null,
    confusables: null,
  };
}

async function main() {
  console.log(`Đang đọc file: ${FILE_PATH}`);
  const rawData = fs.readFileSync(FILE_PATH, 'utf-8');
  const jsonData = JSON.parse(rawData);

  if (!Array.isArray(jsonData)) {
    throw new Error('File JSON không phải là một mảng (array).');
  }

  console.log(`Đã đọc ${jsonData.length} thành ngữ từ JSON.`);

const records = jsonData.map(toRecord).filter(r => r.hanzi && r.pinyin); 

  const BATCH_SIZE = 100;
  let successCount = 0;

  for (let i = 0; i < records.length; i += BATCH_SIZE) {
    const batch = records.slice(i, i + BATCH_SIZE);
    
    const { error } = await supabase
      .from(TABLE_NAME)
      .upsert(batch, { onConflict: CONFLICT_COLUMN });

    if (error) {
      console.error(`Lỗi ở lô ${i / BATCH_SIZE + 1}:`, error.message);
    } else {
      successCount += batch.length;
      console.log(`Đã upsert ${successCount}/${records.length} dòng...`);
    }
  }

  console.log(`✅ Hoàn tất! Đã upsert thành công ${successCount} dòng.`);
}

main().catch(console.error);