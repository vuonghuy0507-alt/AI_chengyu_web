// Danh sách giọng Azure (dùng chung server & trình duyệt)
export const TTS_VOICES = [
  { id: "zh-CN-XiaoxiaoNeural", vi: "Xiaoxiao — nữ, ấm áp, phổ biến nhất", zh: "晓晓 · 女声，温暖" },
  { id: "zh-CN-YunxiNeural", vi: "Yunxi — nam trẻ, sáng", zh: "云希 · 男声，青年" },
  { id: "zh-CN-XiaochenNeural", vi: "Xiaochen — nữ, tự nhiên, nhẹ nhàng", zh: "晓辰 · 女声，自然" },
  { id: "zh-CN-YunyangNeural", vi: "Yunyang — nam, giọng phát thanh viên chuẩn", zh: "云扬 · 男声，新闻播音" },
  { id: "zh-CN-XiaoyiNeural", vi: "Xiaoyi — nữ trẻ, hoạt bát", zh: "晓伊 · 女声，活泼" },
  { id: "zh-CN-YunjianNeural", vi: "Yunjian — nam, trầm khỏe", zh: "云健 · 男声，浑厚" },
  { id: "zh-CN-XiaohanNeural", vi: "Xiaohan — nữ, điềm tĩnh", zh: "晓涵 · 女声，沉稳" },
  { id: "zh-CN-YunzeNeural", vi: "Yunze — nam lớn tuổi, chậm rãi", zh: "云泽 · 男声，长者" },
] as const;
export type VoiceId = (typeof TTS_VOICES)[number]["id"];
