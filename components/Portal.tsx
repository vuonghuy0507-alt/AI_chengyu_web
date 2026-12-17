"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Đưa popup/modal ra thẳng <body> — luôn nằm trên cùng, lớp tối phủ toàn màn hình,
 * không bị card cha (overflow-hidden / z-index riêng) cắt hoặc che.
 */
export default function Portal({ children }: { children: ReactNode }) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => setEl(document.body), []);
  return el ? createPortal(children, el) : null;
}
