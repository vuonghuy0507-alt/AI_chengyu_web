
import IdiomChat from "@/components/IdiomChat";
import Link from "next/link";
import { notFound } from "next/navigation";

export const instant = false;

interface Idiom {
  id: string;
  word: string;
  pinyin: string;
  explanation: string;
  derivation: string;
  example: string;
}

const idioms: Idiom[] = [
  {
    id: "1",
    word: "亡羊补牢",
    pinyin: "wáng yáng bǔ láo",
    explanation:
      "Mất bò mới lo làm chuồng. Thành ngữ này chỉ việc sau khi mắc sai lầm hoặc gặp tổn thất, kịp thời sửa chữa và khắc phục để tránh hậu quả nghiêm trọng hơn.",
    derivation:
      "Thành ngữ bắt nguồn từ câu chuyện trong sách Chiến Quốc Sách (战国策). Một người chăn cừu bị mất dê vì chuồng bị thủng. Sau khi được khuyên sửa chuồng, người đó ban đầu không nghe. Đến khi mất thêm dê, người đó mới sửa chữa. Câu chuyện nhấn mạnh rằng dù sai lầm đã xảy ra, việc khắc phục vẫn còn có ý nghĩa.",
    example:
      "错误已经犯了，现在亡羊补牢还来得及。",
  },
];

interface PageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function IdiomDetailPage({
  params,
}: PageProps) {
  const { id } = await params;

  const idiom = idioms.find((item) => item.id === id);

  if (!idiom) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/"
          className="mb-8 inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 shadow-sm transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600"
        >
          <span>←</span>
          Quay lại
        </Link>

        <article className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm sm:p-10">
          <header className="mb-10 border-b border-gray-100 pb-8 text-center">
            <h1 className="mb-4 text-5xl font-extrabold tracking-widest text-gray-900 sm:text-7xl">
              {idiom.word}
            </h1>
            <p className="text-xl font-semibold tracking-wide text-red-500 sm:text-2xl">
              {idiom.pinyin}
            </p>
          </header>

          <section className="mb-8">
            <h2 className="mb-3 flex items-center gap-2 text-xl font-bold text-gray-900">
              <span className="h-6 w-1 rounded-full bg-blue-500" />
              Nghĩa
            </h2>
            <p className="text-base leading-8 text-gray-600">
              {idiom.explanation}
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-3 flex items-center gap-2 text-xl font-bold text-gray-900">
              <span className="h-6 w-1 rounded-full bg-blue-500" />
              Nguồn gốc
            </h2>
            <p className="text-base leading-8 text-gray-600">
              {idiom.derivation}
            </p>
          </section>

          <section>
            <h2 className="mb-3 flex items-center gap-2 text-xl font-bold text-gray-900">
              <span className="h-6 w-1 rounded-full bg-blue-500" />
              Ví dụ
            </h2>
            <div className="rounded-xl border border-gray-100 bg-gray-100 p-5">
              <p className="text-lg font-medium leading-8 text-gray-800">
                {idiom.example}
              </p>
            </div>
          </section>
        </article>
      </div>

     <IdiomChat idiomId={id} />
    </main>
  );
}
