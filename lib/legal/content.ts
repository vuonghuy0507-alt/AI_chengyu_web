/**
 * Điều khoản sử dụng & Chính sách bảo mật của 成语之洋.
 * Viết cho website học tiếng Trung phi thương mại tại Việt Nam, tham chiếu
 * Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân. Nhóm nên rà soát lại trước khi công bố chính thức.
 */
export const LEGAL_VERSION = "2026-12-17";

type Section = { h: string; p: string[] };
type Doc = { title: string; updated: string; intro: string; sections: Section[] };

export const TERMS: Record<"vi" | "zh", Doc> = {
  vi: {
    title: "Điều khoản sử dụng",
    updated: "Cập nhật: 17/12/2026",
    intro:
      "Chào mừng bạn đến với 成语之洋 — website học thành ngữ tiếng Trung dành cho người Việt do Nhóm phát triển 成语之洋 vận hành. Khi tạo tài khoản hoặc sử dụng website, bạn đồng ý với các điều khoản dưới đây.",
    sections: [
      { h: "1. Phạm vi dịch vụ", p: ["Website cung cấp công cụ tra cứu, thẻ ôn tập, bài tập, trò chơi “Ra khơi câu thành ngữ” và trợ lý AI “Bác ngư dân biết tuốt” nhằm mục đích học tập, phi thương mại.", "Một số nội dung (giải thích, ví dụ, bài tập) được tạo tự động bởi trí tuệ nhân tạo và có thể chưa chính xác tuyệt đối. Bạn nên đối chiếu với giáo trình hoặc giáo viên khi dùng cho mục đích thi cử, học thuật."] },
      { h: "2. Tài khoản", p: ["Bạn cần đăng ký bằng email hợp lệ và tự bảo mật mật khẩu. Mọi hoạt động diễn ra dưới tài khoản của bạn được coi là do bạn thực hiện.", "Người dưới 16 tuổi nên sử dụng website khi có sự đồng ý và hướng dẫn của cha mẹ hoặc người giám hộ."] },
      { h: "3. Quy tắc sử dụng", p: ["Không dùng website để phát tán nội dung vi phạm pháp luật Việt Nam, xúc phạm, quấy rối hoặc vi phạm quyền của người khác.", "Không cố ý tấn công, dò quét, khai thác lỗ hổng, tải dữ liệu hàng loạt bằng công cụ tự động hoặc can thiệp vào hoạt động bình thường của hệ thống.", "Nội dung bạn gửi (câu hỏi cho trợ lý AI, bài văn cần phân tích, báo lỗi, ý kiến) phải do bạn có quyền sử dụng."] },
      { h: "4. Sở hữu trí tuệ", p: ["Giao diện, hình minh họa, mã nguồn và bộ dữ liệu biên soạn thuộc về Nhóm phát triển 成语之洋 hoặc các nguồn mở được ghi nhận. Bạn được sử dụng cho mục đích học tập cá nhân; không sao chép hàng loạt để kinh doanh khi chưa được đồng ý.", "Bạn giữ quyền đối với nội dung do mình tạo ra (ghi chú thẻ ôn tập, bài văn)."] },
      { h: "5. Giới hạn trách nhiệm", p: ["Website được cung cấp “như hiện có”. Chúng tôi nỗ lực duy trì hoạt động ổn định nhưng không cam kết không gián đoạn hoặc không có lỗi, và không chịu trách nhiệm cho thiệt hại gián tiếp phát sinh từ việc sử dụng nội dung học tập."] },
      { h: "6. Thay đổi và chấm dứt", p: ["Chúng tôi có thể cập nhật điều khoản; phiên bản mới sẽ được thông báo khi bạn truy cập. Bạn có thể ngừng sử dụng và yêu cầu xóa tài khoản bất cứ lúc nào qua mục “Ý kiến người dùng”.", "Tài khoản vi phạm nghiêm trọng các quy tắc trên có thể bị tạm khóa hoặc xóa."] },
      { h: "7. Luật áp dụng", p: ["Điều khoản này được điều chỉnh bởi pháp luật nước Cộng hòa Xã hội Chủ nghĩa Việt Nam."] },
    ],
  },
  zh: {
    title: "使用条款",
    updated: "更新日期：2026年12月17日",
    intro: "欢迎来到「成语之洋」——由成语之洋开发团队运营、面向越南学习者的中文成语学习网站。注册或使用本网站，即表示你同意以下条款。",
    sections: [
      { h: "一、服务范围", p: ["本网站提供成语查询、复习卡片、练习、“出海钓成语”游戏及AI助手“万事通渔夫”，仅用于非商业学习目的。", "部分内容（释义、例句、练习）由人工智能自动生成，可能存在不准确之处。用于考试或学术用途时，请对照教材或咨询老师。"] },
      { h: "二、账户", p: ["请使用有效邮箱注册并妥善保管密码。以你的账户进行的一切操作均视为你本人所为。", "未满16岁的用户应在父母或监护人同意和指导下使用本网站。"] },
      { h: "三、使用规范", p: ["不得利用本网站传播违反越南法律、侮辱、骚扰或侵犯他人权益的内容。", "不得故意攻击、扫描、利用漏洞、使用自动化工具批量抓取数据或干扰系统正常运行。", "你提交的内容（向AI提问、作文、纠错、反馈）应为你有权使用的内容。"] },
      { h: "四、知识产权", p: ["网站界面、插画、源代码及整理的数据归成语之洋开发团队或已注明的开源来源所有。你可用于个人学习，未经同意不得大量复制用于商业用途。", "你对自己创作的内容（卡片笔记、作文）保留权利。"] },
      { h: "五、责任限制", p: ["本网站按“现状”提供。我们努力保持稳定运行，但不保证不中断或无错误，对因使用学习内容而产生的间接损失不承担责任。"] },
      { h: "六、变更与终止", p: ["我们可能更新本条款，新版本将在你访问时提示。你可随时停止使用，并通过“用户反馈”申请删除账户。", "严重违反上述规范的账户可能被暂停或删除。"] },
      { h: "七、适用法律", p: ["本条款受越南社会主义共和国法律管辖。"] },
    ],
  },
};

export const PRIVACY: Record<"vi" | "zh", Doc> = {
  vi: {
    title: "Chính sách bảo mật & quyền riêng tư",
    updated: "Cập nhật: 17/12/2026",
    intro:
      "Chúng tôi tôn trọng quyền riêng tư của bạn và xử lý dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân. Chính sách này giải thích chúng tôi thu thập gì, dùng để làm gì và quyền của bạn.",
    sections: [
      { h: "1. Dữ liệu chúng tôi thu thập", p: ["Thông tin tài khoản: email, tên hiển thị, ảnh đại diện (nếu bạn tải lên).", "Dữ liệu học tập: thành ngữ đã lưu vào thẻ ôn tập, chuỗi ngày “ra khơi”, kết quả bài tập (lưu trên thiết bị của bạn).", "Nội dung bạn gửi: câu hỏi cho trợ lý AI, bài văn cần phân tích, báo lỗi và ý kiến.", "Dữ liệu kỹ thuật tối thiểu: nhật ký lỗi máy chủ, cài đặt ngôn ngữ và âm thanh lưu trong trình duyệt (localStorage). Chúng tôi không dùng cookie quảng cáo.", "Vị trí gần đúng (thành phố) suy ra từ địa chỉ IP chỉ dùng để hiển thị thời tiết trong trò chơi câu cá; chúng tôi không lưu vị trí này."] },
      { h: "2. Mục đích sử dụng", p: ["Cung cấp và cá nhân hóa việc học (lưu thẻ, tính chuỗi ngày, tạo bài tập).", "Trả lời câu hỏi và phân tích bài văn bằng trí tuệ nhân tạo.", "Bảo mật tài khoản, khắc phục lỗi, cải thiện chất lượng dữ liệu thành ngữ.", "Chúng tôi KHÔNG bán, cho thuê dữ liệu cá nhân và không dùng cho mục đích quảng cáo."] },
      { h: "3. Bên thứ ba xử lý dữ liệu", p: ["Supabase: lưu tài khoản và dữ liệu học tập (máy chủ có thể đặt ngoài Việt Nam).", "Google Gemini: xử lý nội dung câu hỏi/bài văn bạn gửi để tạo câu trả lời. Vui lòng không nhập thông tin nhạy cảm (số giấy tờ, tài khoản ngân hàng, sức khỏe…) vào ô chat hoặc bài văn.", "Vercel: lưu trữ và vận hành website."] },
      { h: "4. Lưu trữ và bảo mật", p: ["Dữ liệu được truyền qua kết nối mã hóa (HTTPS); mỗi người dùng chỉ truy cập được dữ liệu của chính mình nhờ cơ chế phân quyền theo dòng (RLS).", "Dữ liệu được lưu trong thời gian bạn còn sử dụng tài khoản và được xóa trong vòng 30 ngày kể từ khi bạn yêu cầu xóa tài khoản, trừ khi pháp luật yêu cầu khác."] },
      { h: "5. Quyền của bạn", p: ["Được biết, truy cập, chỉnh sửa (đổi tên, ảnh đại diện) và yêu cầu xóa dữ liệu cá nhân.", "Rút lại sự đồng ý bất cứ lúc nào; khi đó chúng tôi sẽ ngừng xử lý và xóa tài khoản của bạn.", "Gửi yêu cầu qua mục “Ý kiến người dùng” trong menu tài khoản; chúng tôi phản hồi trong vòng 72 giờ làm việc."] },
      { h: "6. Trẻ em", p: ["Người dùng dưới 16 tuổi cần có sự đồng ý của cha mẹ hoặc người giám hộ trước khi đăng ký."] },
      { h: "7. Thay đổi chính sách", p: ["Khi chính sách thay đổi, chúng tôi sẽ yêu cầu bạn xác nhận lại trước khi tiếp tục sử dụng."] },
    ],
  },
  zh: {
    title: "隐私政策",
    updated: "更新日期：2026年12月17日",
    intro: "我们尊重你的隐私，并依照越南第13/2023/NĐ-CP号关于个人数据保护的法令处理个人数据。本政策说明我们收集哪些信息、用途以及你的权利。",
    sections: [
      { h: "一、我们收集的数据", p: ["账户信息：邮箱、昵称、头像（如你上传）。", "学习数据：加入复习卡片的成语、连续“出海”天数、练习结果（保存在你的设备上）。", "你提交的内容：向AI提出的问题、需要分析的作文、纠错与反馈。", "必要的技术数据：服务器错误日志，保存在浏览器中的语言与声音设置（localStorage）。我们不使用广告类Cookie。", "根据IP地址推断的大致位置（城市）仅用于在钓鱼游戏中显示天气，我们不会保存该位置。"] },
      { h: "二、使用目的", p: ["提供并个性化学习服务（保存卡片、计算连续天数、生成练习）。", "借助人工智能回答问题、分析作文。", "保障账户安全、修复错误、提升成语数据质量。", "我们不会出售或出租个人数据，也不会用于广告。"] },
      { h: "三、第三方数据处理方", p: ["Supabase：存储账户与学习数据（服务器可能位于越南境外）。", "Google Gemini：处理你提交的问题或作文以生成回答。请勿在聊天框或作文中输入敏感信息（证件号码、银行账户、健康信息等）。", "Vercel：网站托管与运行。"] },
      { h: "四、存储与安全", p: ["数据通过加密连接（HTTPS）传输；行级权限（RLS）确保每位用户只能访问自己的数据。", "数据在你使用账户期间保存，并在你申请删除账户后30天内删除，法律另有规定的除外。"] },
      { h: "五、你的权利", p: ["知情、访问、修改（更改昵称、头像）及要求删除个人数据。", "随时撤回同意；届时我们将停止处理并删除你的账户。", "请通过账户菜单中的“用户反馈”提交请求，我们将在72个工作小时内回复。"] },
      { h: "六、未成年人", p: ["未满16岁的用户须在父母或监护人同意后注册。"] },
      { h: "七、政策变更", p: ["政策变更时，我们会在你继续使用前请你重新确认。"] },
    ],
  },
};
