import { redirect } from "next/navigation";

// Đường dẫn cũ /idiom/[id] -> trang Kho thành ngữ mới
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/dictionary?id=${encodeURIComponent(id)}`);
}
