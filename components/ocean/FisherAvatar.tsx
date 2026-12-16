/** Avatar chatbot "Bác ngư dân biết tuốt" — ảnh nhóm gửi (public/chatbot-avatar.jpg). */
export default function FisherAvatar({ className = "" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/chatbot-avatar.jpg" alt="" aria-hidden className={`block object-cover ${className}`} draggable={false} />;
}
