
"use client";

import { useEffect, useState } from "react";

interface SearchBarProps {
  onSearch: (value: string) => void;
  placeholder?: string;
}

export default function SearchBar({
  onSearch,
  placeholder = "Tìm kiếm thành ngữ tiếng Trung...",
}: SearchBarProps) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      onSearch(query.trim());
    }, 300);

    return () => clearTimeout(timer);
  }, [query, onSearch]);

  return (
    <div className="relative w-full max-w-2xl">
      {/* Search icon */}
      <div className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="w-5 h-5 text-gray-400"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <circle cx="11" cy="11" r="7" />
          <path
            strokeLinecap="round"
            d="m16 16 4 4"
          />
        </svg>
      </div>

      {/* Input */}
      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-gray-200 bg-white py-3 pl-12 pr-12 text-gray-800 shadow-sm outline-none transition-all placeholder:text-gray-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
      />

      {/* Clear button */}
      {query && (
        <button
          type="button"
          onClick={() => setQuery("")}
          aria-label="Xóa nội dung tìm kiếm"
          className="absolute inset-y-0 right-0 flex items-center pr-4 text-gray-400 hover:text-gray-700"
        >
          ✕
        </button>
      )}
    </div>
  );
}

