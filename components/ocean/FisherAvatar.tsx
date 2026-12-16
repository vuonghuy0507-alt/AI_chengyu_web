import { Fisherman } from "./FishingStage";

/** Ảnh đại diện chatbot: cắt phần đầu bác ngư dân (đồng bộ với ngư dân trang câu cá) */
export default function FisherAvatar({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="352 108 120 112" className={className} aria-hidden>
      <rect x="352" y="108" width="120" height="112" fill="#BAE6FD" />
      <Fisherman />
    </svg>
  );
}
