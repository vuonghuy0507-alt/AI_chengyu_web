

"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useEffect, useMemo, useRef, useState } from "react";

interface IdiomChatProps {
  idiomId: string;
}

const suggestedQuestions = [
  "Sắc thái của từ này là gì?",
  "Cho tôi ví dụ dễ hiểu",
  "Lỗi hiểu sai phổ biến?",
];

export default function IdiomChat({ idiomId }: IdiomChatProps) {
  const [input, setInput] = useState("");

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Cấu hình API và gửi idiomId kèm theo request
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        body: {
          idiomId,
        },
      }),
    [idiomId]
  );

  const {
    messages,
    sendMessage,
    status,
    error,
  } = useChat({
    transport,
  });

  // Kiểm tra trạng thái AI đang trả lời
  const isLoading =
    status === "submitted" || status === "streaming";

  // Tự động cuộn xuống tin nhắn mới nhất
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, status]);

  // Gửi tin nhắn
  const handleSend = (text?: string) => {
    const message = (text ?? input).trim();

    if (!message || isLoading) return;

    sendMessage({
      text: message,
    });

    setInput("");
  };

  // Xử lý nhấn Enter
  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="mx-auto mt-8 w-full max-w-4xl overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">

      {/* Header */}
      <div className="border-b border-gray-200 px-6 py-4">
        <h2 className="text-xl font-bold text-gray-800">
          Hỏi AI về thành ngữ này
        </h2>

        <p className="mt-1 text-sm text-gray-500">
          Đặt câu hỏi để hiểu rõ hơn về thành ngữ.
        </p>
      </div>

      {/* Chat messages */}
      <div className="h-[350px] space-y-4 overflow-y-auto bg-gray-50 p-6">

        {messages.length === 0 && (
          <div className="flex h-full items-center justify-center">
            <p className="text-center text-sm text-gray-400">
              Bạn muốn tìm hiểu điều gì về thành ngữ này?
            </p>
          </div>
        )}

        {messages.map((message) => {
          const isUser = message.role === "user";

          return (
            <div
              key={message.id}
              className={`flex ${
                isUser ? "justify-end" : "justify-start"
              }`}
            >
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  isUser
                    ? "rounded-br-none bg-blue-600 text-white"
                    : "rounded-bl-none bg-gray-200 text-gray-800"
                }`}
              >
                {message.parts.map((part, index) => {
                  if (part.type === "text") {
                    return (
                      <span key={index} className="whitespace-pre-wrap">
                        {part.text}
                      </span>
                    );
                  }

                  return null;
                })}
              </div>
            </div>
          );
        })}

        {/* Loading indicator */}
        {isLoading && (
          <div className="flex justify-start">
            <div className="rounded-2xl rounded-bl-none bg-gray-200 px-4 py-3 text-sm text-gray-500">
              <span className="animate-pulse">
                AI đang trả lời...
              </span>
            </div>
          </div>
        )}

        {/* Error message */}
        {error && (
          <div className="text-sm text-red-500">
            Đã xảy ra lỗi: {error.message}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Suggested questions */}
      <div className="px-6 pt-4">
        <p className="mb-3 text-xs font-medium text-gray-500">
          Câu hỏi gợi ý
        </p>

        <div className="flex flex-wrap gap-2">
          {suggestedQuestions.map((question) => (
            <button
              key={question}
              type="button"
              onClick={() => handleSend(question)}
              disabled={isLoading}
              className="rounded-full border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {question}
            </button>
          ))}
        </div>
      </div>

      {/* Input area */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="flex gap-3 p-6"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Nhập câu hỏi của bạn..."
          disabled={isLoading}
          className="min-w-0 flex-1 rounded-xl border border-gray-300 px-4 py-3 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
        />

        <button
          type="submit"
          disabled={!input.trim() || isLoading}
          className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? "Đang gửi..." : "Gửi"}
        </button>
      </form>
    </div>
  );
}
