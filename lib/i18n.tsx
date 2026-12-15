"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "vi" | "zh";

const dict = {
  "nav.home": { vi: "Trang chủ", zh: "首页" },
  "nav.dict": { vi: "Kho thành ngữ", zh: "成语库" },
  "nav.exercise": { vi: "Tạo bài tập", zh: "生成练习" },
  "nav.flash": { vi: "Flashcard", zh: "闪卡" },
  "nav.login": { vi: "Đăng nhập / Đăng ký", zh: "登录 / 注册" },
  "nav.logout": { vi: "Đăng xuất", zh: "退出登录" },
  "nav.hello": { vi: "Chào", zh: "你好" },
  "quote.sub": { vi: "Cưỡi gió rẽ sóng — thành ngữ cùng bạn tiến bước", zh: "乘风破浪，成语伴你前行" },
  "loader.jokes": {
    vi: "Đang thả lưới vớt thành ngữ...|Cá heo đang chở dữ liệu tới...|Sóng hơi to, đợi xíu nha...|Sao biển đang tra từ điển...|Bạch tuộc dùng 8 tay để tải trang...",
    zh: "正在撒网捞成语……|海豚正在运送数据……|浪有点大，稍等一下……|海星正在查词典……|章鱼用八只手帮你加载……",
  },
  "home.hero": { vi: "Ra khơi cùng thành ngữ", zh: "与成语一起出海" },
  "home.heroSub": { vi: "Tra cứu – Lưu flashcard – Luyện tập – Hỏi AI 24/7, tất cả trong một đại dương.", zh: "查询、闪卡、练习、AI问答，尽在一片海洋。" },
  "home.search": { vi: "Tra thành ngữ ngay", zh: "马上查成语" },
  "home.today": { vi: "Thông điệp hôm nay", zh: "今日寄语" },
  "home.replay": { vi: "Xem lại cảnh câu cá", zh: "重看钓鱼" },
  "home.f.dict": { vi: "Tra cứu thông minh với AI đoán từ, giọng nói, viết tay", zh: "AI联想、语音、手写智能查询" },
  "home.f.flash": { vi: "Lưu & tự thiết kế flashcard của riêng bạn", zh: "收藏并自定义你的闪卡" },
  "home.f.ex": { vi: "3 dạng bài: điền chữ, kéo thả, đúng/sai", zh: "三种题型：填空、拖拽、判断" },
  "home.f.chat": { vi: "Cá Heo AI giải đáp mọi thắc mắc 24/7", zh: "AI海豚24小时答疑" },
  "fish.title": { vi: "Câu Cá Thành Ngữ", zh: "成语钓鱼" },
  "fish.sub": { vi: "Mỗi ngày một con cá — mỗi ngày một thông điệp", zh: "每天一条鱼，每天一句寄语" },
  "fish.cast": { vi: "🎣 Câu thành ngữ ngay!", zh: "🎣 马上钓成语！" },
  "fish.biting": { vi: "Cá đang cắn câu...", zh: "鱼儿上钩中……" },
  "fish.accept": { vi: "Nhận thông điệp", zh: "收下寄语" },
  "fish.copy": { vi: "Copy thông điệp", zh: "复制寄语" },
  "fish.detail": { vi: "Xem chi tiết", zh: "查看详情" },
  "fish.skip": { vi: "Bỏ qua", zh: "跳过" },
  "fish.caught": { vi: "Bạn câu được", zh: "你钓到了" },
  "search.ph": { vi: "Gõ chữ Hán, pinyin (có/không dấu) hoặc nghĩa tiếng Việt...", zh: "输入汉字、拼音或越南语释义……" },
  "search.ai": { vi: "✨ AI gợi ý", zh: "✨ AI推荐" },
  "search.none": { vi: "Không tìm thấy trong kho — xem AI gợi ý bên dưới", zh: "库中未找到——看看AI推荐" },
  "search.notInDb": { vi: "chưa có trong kho", zh: "库中暂无" },
  "search.voice": { vi: "Tìm bằng giọng nói", zh: "语音搜索" },
  "search.hand": { vi: "Viết tay", zh: "手写" },
  "search.listening": { vi: "Đang nghe... hãy nói", zh: "正在听……请说话" },
  "dict.empty": { vi: "Hãy tìm một thành ngữ để bắt đầu khám phá đại dương 🌊", zh: "搜索一个成语，开始探索海洋吧 🌊" },
  "dict.popular": { vi: "Gợi ý cho bạn", zh: "为你推荐" },
  "dict.results": { vi: "Kết quả", zh: "结果" },
  "sec.overview": { vi: "Tổng quan (Word)", zh: "概览 (Word)" },
  "sec.story": { vi: "Điển tích (Story)", zh: "典故 (Story)" },
  "sec.sentence": { vi: "Câu ví dụ (Sentence)", zh: "例句 (Sentence)" },
  "sec.compound": { vi: "Từ ghép/Cụm từ", zh: "组词/近反义" },
  "sec.feedback": { vi: "Báo lỗi (FEEDBACK)", zh: "纠错 (FEEDBACK)" },
  "d.meaning": { vi: "Nghĩa & Giải thích", zh: "释义与解释" },
  "d.vn": { vi: "Tiếng Việt", zh: "越南语" },
  "d.cn": { vi: "Tiếng Trung", zh: "中文" },
  "d.origin": { vi: "Xuất xứ", zh: "出处" },
  "d.breakdown": { vi: "Chiết tự", zh: "拆字" },
  "d.syn": { vi: "近义词 · Đồng nghĩa", zh: "近义词" },
  "d.ant": { vi: "反义词 · Trái nghĩa", zh: "反义词" },
  "d.confuse": { vi: "Lưu ý (Dễ nhầm lẫn)", zh: "注意（易混淆）" },
  "d.noStory": { vi: "Thành ngữ này chưa có điển tích trong kho.", zh: "该成语暂无典故。" },
  "d.copy": { vi: "Copy thành ngữ", zh: "复制成语" },
  "d.save": { vi: "Lưu vào Flashcard", zh: "加入闪卡" },
  "d.saved": { vi: "Đã lưu Flashcard", zh: "已加入闪卡" },
  "d.download": { vi: "Tải thẻ", zh: "下载卡片" },
  "d.aiFill": { vi: "AI đang bổ sung thông tin còn thiếu...", zh: "AI正在补充缺失信息……" },
  "d.aiNote": { vi: "Nội dung do AI bổ sung, có thể chưa chính xác tuyệt đối", zh: "AI补充内容，仅供参考" },
  "d.askAi": { vi: "Hỏi AI về thành ngữ này", zh: "向AI提问" },
  "d.fbPh": { vi: "Bạn thấy thông tin nào sai? Mô tả giúp tụi mình nhé...", zh: "发现错误？请描述一下……" },
  "d.fbSend": { vi: "Gửi báo lỗi", zh: "提交" },
  "c.title": { vi: "Phân tích chữ Hán", zh: "汉字解析" },
  "c.hanviet": { vi: "Âm Hán Việt", zh: "汉越音" },
  "c.strokes": { vi: "Số nét", zh: "笔画数" },
  "c.order": { vi: "Thứ tự nét", zh: "笔顺" },
  "c.form": { vi: "Cấu tạo chữ", zh: "字形结构" },
  "c.replay": { vi: "Viết lại", zh: "重播" },
  "c.practice": { vi: "Luyện viết (Writing practice)", zh: "练习书写" },
  "c.practicing": { vi: "Hãy viết theo đúng thứ tự nét vào ô bên trên ✍️", zh: "请按笔顺在上方书写 ✍️" },
  "c.done": { vi: "Tuyệt vời! Bạn viết đúng rồi 🎉", zh: "太棒了！写对了 🎉" },
  "c.mistakes": { vi: "lỗi", zh: "处错误" },
  "f.title": { vi: "Bộ Flashcard của bạn", zh: "你的闪卡" },
  "f.empty": { vi: "Chưa có thẻ nào. Hãy vào Kho thành ngữ và bấm “Lưu vào Flashcard” nhé!", zh: "还没有闪卡。去成语库点击“加入闪卡”吧！" },
  "f.goDict": { vi: "Đến Kho thành ngữ", zh: "去成语库" },
  "f.grid": { vi: "Dạng lưới", zh: "网格" },
  "f.slide": { vi: "Trình chiếu", zh: "逐张" },
  "f.flip": { vi: "Bấm để lật", zh: "点击翻转" },
  "f.custom": { vi: "Cá nhân hóa thẻ", zh: "自定义卡片" },
  "f.front": { vi: "Mặt trước", zh: "正面" },
  "f.back": { vi: "Mặt sau", zh: "背面" },
  "f.fields": { vi: "Thông tin hiển thị", zh: "显示内容" },
  "f.note": { vi: "Ghi chú của bạn", zh: "你的笔记" },
  "f.saveChange": { vi: "Lưu thay đổi", zh: "保存修改" },
  "f.reset": { vi: "Khôi phục mặc định", zh: "恢复默认" },
  "f.delete": { vi: "Xóa thẻ", zh: "删除卡片" },
  "f.copy": { vi: "Copy nội dung", zh: "复制内容" },
  "f.download": { vi: "Tải xuống", zh: "下载" },
  "f.prev": { vi: "Thẻ trước", zh: "上一张" },
  "f.next": { vi: "Thẻ sau", zh: "下一张" },
  "f.practice": { vi: "Tạo bài tập từ bộ thẻ này", zh: "用这些卡片生成练习" },
  "ex.title": { vi: "Xưởng bài tập", zh: "练习工坊" },
  "ex.fromFlash": { vi: "Tạo bài tập từ thành ngữ trong Flashcard", zh: "用闪卡中的成语出题" },
  "ex.fromPick": { vi: "Tạo bài tập từ thành ngữ bạn tự chọn", zh: "用自选成语出题" },
  "ex.pickPh": { vi: "Tìm và chọn thành ngữ...", zh: "搜索并选择成语……" },
  "ex.selected": { vi: "Đã chọn", zh: "已选" },
  "ex.generate": { vi: "Tạo đề luyện tập", zh: "生成练习题" },
  "ex.generating": { vi: "AI đang soạn đề...", zh: "AI正在出题……" },
  "ex.needOne": { vi: "Hãy chọn ít nhất 1 thành ngữ", zh: "请至少选择1个成语" },
  "ex.fill": { vi: "Dạng 1 — Điền chữ Hán khuyết (填空题)", zh: "题型一：填空题" },
  "ex.drag": { vi: "Dạng 2 — Kéo thả thành ngữ vào câu (拖拽匹配题)", zh: "题型二：拖拽匹配题" },
  "ex.tf": { vi: "Dạng 3 — Phán đoán Đúng/Sai (TRUE/FALSE)", zh: "题型三：判断题" },
  "ex.check": { vi: "Kiểm tra", zh: "检查" },
  "ex.checkAll": { vi: "Kiểm tra đáp án", zh: "核对答案" },
  "ex.dragHint": { vi: "Kéo thẻ thả vào chỗ trống (hoặc chạm thẻ rồi chạm chỗ trống)", zh: "拖动卡片到空格（或先点卡片再点空格）" },
  "ex.score": { vi: "Điểm", zh: "得分" },
  "ex.reset": { vi: "Làm lại", zh: "重做" },
  "ex.regen": { vi: "Tạo đề mới", zh: "重新出题" },
  "ex.copy": { vi: "Copy đề", zh: "复制题目" },
  "ex.download": { vi: "Tải kết quả", zh: "下载结果" },
  "ex.correct": { vi: "Chính xác!", zh: "正确！" },
  "ex.wrong": { vi: "Chưa đúng", zh: "不对哦" },
  "ex.answer": { vi: "Đáp án", zh: "答案" },
  "ex.explain": { vi: "Giải thích", zh: "解析" },
  "ex.emptyFlash": { vi: "Flashcard đang trống — hãy lưu vài thành ngữ trước hoặc chọn nguồn “tự chọn”.", zh: "闪卡为空——请先收藏成语或选择“自选”。" },
  "ex.done": { vi: "Hoàn thành!", zh: "完成！" },
  "chat.title": { vi: "Cá Heo AI · 24/7", zh: "AI海豚 · 24/7" },
  "chat.hello": {
    vi: "Xin chào! Mình là Cá Heo AI 🐬. Bạn cần phân biệt thành ngữ, đặt câu hay tìm hiểu điển tích? Hỏi mình bất cứ lúc nào nhé!",
    zh: "你好！我是AI海豚🐬。辨析成语、造句、了解典故，随时问我吧！",
  },
  "chat.ph": { vi: "Nhập câu hỏi về thành ngữ...", zh: "输入关于成语的问题……" },
  "chat.typing": { vi: "AI đang gõ", zh: "AI正在输入" },
  "chat.q1": { vi: "Phân biệt 2 thành ngữ gần nghĩa", zh: "辨析两个近义成语" },
  "chat.q2": { vi: "Cho ví dụ với thành ngữ này", zh: "用这个成语举例" },
  "chat.q3": { vi: "Kiểm tra câu mình đặt", zh: "帮我检查造句" },
  "chat.q4": { vi: "Kể điển tích của thành ngữ này", zh: "讲讲这个成语的典故" },
  "chat.copy": { vi: "Copy", zh: "复制" },
  "chat.clear": { vi: "Cuộc trò chuyện mới", zh: "新对话" },
  "chat.ctx": { vi: "Đang hỏi về", zh: "当前成语" },
  "toast.copied": { vi: "Đã copy!", zh: "已复制！" },
  "toast.saved": { vi: "Đã lưu vào Flashcard 🐚", zh: "已加入闪卡 🐚" },
  "toast.unsaved": { vi: "Đã bỏ khỏi Flashcard", zh: "已移出闪卡" },
  "toast.error": { vi: "Có lỗi xảy ra, thử lại nhé", zh: "出错了，请重试" },
  "toast.fbSent": { vi: "Cảm ơn bạn đã báo lỗi!", zh: "感谢反馈！" },
  "auth.login": { vi: "Đăng nhập", zh: "登录" },
  "auth.signup": { vi: "Đăng ký", zh: "注册" },
  "auth.email": { vi: "Email", zh: "邮箱" },
  "auth.password": { vi: "Mật khẩu", zh: "密码" },
  "auth.name": { vi: "Tên hiển thị", zh: "昵称" },
  "auth.welcome": { vi: "Chào mừng lên thuyền!", zh: "欢迎登船！" },
  "auth.sub": { vi: "Đăng nhập để câu cá thành ngữ mỗi ngày và lưu flashcard của bạn.", zh: "登录后每天钓成语、保存闪卡。" },
  "auth.checkMail": { vi: "Đăng ký thành công! Hãy mở email để xác nhận tài khoản rồi đăng nhập.", zh: "注册成功！请查收邮件确认后登录。" },
  "auth.loading": { vi: "Đang xử lý...", zh: "处理中……" },
  "common.close": { vi: "Đóng", zh: "关闭" },
  "common.loading": { vi: "Đang tải...", zh: "加载中……" },
  "common.demo": {
    vi: "Chế độ demo: chưa cấu hình Supabase nên đang dùng 50 thành ngữ mẫu.",
    zh: "演示模式：未配置Supabase，正在使用50个示例成语。",
  },
} satisfies Record<string, Record<Lang, string>>;

export type DictKey = keyof typeof dict;

interface Ctx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (k: DictKey) => string;
}

const LangContext = createContext<Ctx>({ lang: "vi", setLang: () => {}, t: (k) => dict[k].vi });

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("vi");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("chengyu:lang");
      if (saved === "zh" || saved === "vi") setLangState(saved);
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "vi";
  }, [lang]);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem("chengyu:lang", l);
    } catch {}
  }, []);
  const t = useCallback((k: DictKey) => dict[k]?.[lang] ?? String(k), [lang]);
  return <LangContext.Provider value={{ lang, setLang, t }}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);
