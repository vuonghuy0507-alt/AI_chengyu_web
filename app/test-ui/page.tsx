"use client";
import SearchBar from "@/components/SearchBar";
import IdiomCard from "@/components/IdiomCard";

export default function TestPage() {
  const mockIdiom = {
    id: "1",
    word: "亡羊补牢",
    pinyin: "wáng yáng bǔ láo",
    explanation: "Mất bò mới lo làm chuồng. Nghĩa là dù đã muộn nhưng vẫn còn kịp để sửa chữa sai lầm.",
  };

  return (
    <div className="p-10 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Test Giao Diện</h1>
      <SearchBar onSearch={(q) => console.log(q)} />
      <div className="mt-6">
        <IdiomCard idiom={mockIdiom} />
      </div>
    </div>
  );
}