import { redirect } from "next/navigation";

// Bộ sưu tập cũ đã gộp vào Flashcard
export default function Page() {
  redirect("/flashcards");
}
