/** Avatar chatbot "Bác ngư dân biết tuốt" — ảnh nhóm gửi (public/chatbot-avatar.png). */
export default function FisherAvatar({ className = "" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/chatbot-avatar.png" alt="" aria-hidden className={`block rounded-full object-cover ${className}`} draggable={false} />;
}
