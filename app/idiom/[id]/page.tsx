
import IdiomChat from "@/components/IdiomChat";
import Link from "next/link";
import { notFound } from "next/navigation";
import SaveButton from "@/components/SaveButton"; // Import nút Lưu của B

export default async function IdiomDetailPage({ params }: { params: { id: string } }) {
  const { id } = params;
  // Tạm thời dùng dữ liệu giả lập (sau này B sẽ nối Database vào)
  const idiom = {
    id: id,
    word: "亡羊补牢",
    pinyin: "wáng yáng bǔ láo",
    explanation: "Mất bò mới lo làm chuồng...",
    derivation: "Nguồn gốc...",
    example: "Câu ví dụ..."
  };

  if (!idiom) return notFound();

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="mb-8 inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 shadow-sm">
          <span>←</span> Quay lại
        </Link>

        <article className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm sm:p-10">
          <header className="mb-10 border-b border-gray-100 pb-8 text-center flex flex-col items-center">
            {/* NÚT LƯU CỦA B ĐÂY */}
            <SaveButton idiomId={idiom.id} isSavedInitially={false} />
            
            <h1 className="mt-4 mb-4 text-5xl font-extrabold tracking-widest text-gray-900 sm:text-7xl">
              {idiom.word}
            </h1>
            <p className="text-xl font-semibold tracking-wide text-red-500 sm:text-2xl">
              {idiom.pinyin}
            </p>
          </header>

          <section className="mb-8">
            <h2 className="mb-3 flex items-center gap-2 text-xl font-bold text-gray-900">Nghĩa</h2>
            <p className="text-base leading-8 text-gray-600">{idiom.explanation}</p>
          </section>

          <section className="mb-8">
            <h2 className="mb-3 flex items-center gap-2 text-xl font-bold text-gray-900">Nguồn gốc</h2>
            <p className="text-base leading-8 text-gray-600">{idiom.derivation}</p>
          </section>

          <section>
            <h2 className="mb-3 flex items-center gap-2 text-xl font-bold text-gray-900">Ví dụ</h2>
            <div className="rounded-xl border border-gray-100 bg-gray-100 p-5">
              <p className="text-lg font-medium leading-8 text-gray-800">{idiom.example}</p>
            </div>
          </section>
        </article>
      </div>

     <IdiomChat idiomId={id} />
    </main>
  );
}