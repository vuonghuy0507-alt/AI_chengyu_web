import { Fragment, type ReactNode } from "react";

/** Hiển thị markdown đơn giản (in đậm, gạch đầu dòng, tiêu đề, bảng thô) an toàn, không dùng innerHTML */
function inline(text: string, keyBase: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g);
  return parts.map((p, i) => {
    const k = `${keyBase}-${i}`;
    if (p.startsWith("**") && p.endsWith("**")) return <strong key={k} className="font-bold text-sea-800">{p.slice(2, -2)}</strong>;
    if (p.startsWith("`") && p.endsWith("`")) return <code key={k} className="rounded bg-sea-100 px-1">{p.slice(1, -1)}</code>;
    if (p.length > 2 && p.startsWith("*") && p.endsWith("*")) return <em key={k}>{p.slice(1, -1)}</em>;
    return <Fragment key={k}>{p}</Fragment>;
  });
}

export default function RichText({ text }: { text: string }) {
  const lines = text.replace(/\r/g, "").split("\n");
  return (
    <div className="space-y-1 break-words">
      {lines.map((raw, i) => {
        const line = raw.trimEnd();
        if (!line.trim()) return <div key={i} className="h-1" />;
        if (/^\s*\|?\s*:?-{3,}/.test(line)) return null;
        const h = line.match(/^#{1,4}\s+(.*)$/);
        if (h) return <p key={i} className="pt-1 font-bold text-sea-800">{inline(h[1], `h${i}`)}</p>;
        const li = line.match(/^(\s*)([-*•]|\d+[.)])\s+(.*)$/);
        if (li)
          return (
            <div key={i} className="flex gap-2" style={{ paddingLeft: Math.min(li[1].length, 6) * 6 }}>
              <span className="text-sea-600">{/\d/.test(li[2]) ? li[2] : "•"}</span>
              <span>{inline(li[3], `l${i}`)}</span>
            </div>
          );
        if (line.trim().startsWith("|"))
          return (
            <div key={i} className="grid auto-cols-fr grid-flow-col gap-2 border-b border-sea-200/70 py-0.5 text-[13px]">
              {line.split("|").filter((c) => c.trim()).map((c, j) => (
                <span key={j}>{inline(c.trim(), `t${i}-${j}`)}</span>
              ))}
            </div>
          );
        return <p key={i}>{inline(line, `p${i}`)}</p>;
      })}
    </div>
  );
}
