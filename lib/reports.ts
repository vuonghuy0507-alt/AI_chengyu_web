import "server-only";
import ExcelJS from "exceljs";
import nodemailer from "nodemailer";
import { appendRecord, listRecords } from "./store";
import { SURVEY, type SurveyAnswers } from "./survey";
import { createAdminClient } from "./supabase/admin";

/**
 * Hai file Excel RIÊNG BIỆT, cập nhật mỗi khi có phản hồi mới:
 *  - "Y_kien_nguoi_dung.xlsx": khảo sát lựa chọn + số sao + góp ý
 *  - "Bao_loi_thanh_ngu.xlsx": báo lỗi kèm tên thành ngữ
 * Mỗi lần có phản hồi: lưu bản ghi -> dựng lại toàn bộ file -> lưu bản mới nhất vào kho -> gửi email kèm file.
 * Gửi mail qua Gmail (App Password) — cần biến môi trường GMAIL_APP_PASSWORD trên Vercel.
 */
export const REPORT_TO = process.env.FEEDBACK_EMAIL_TO || "chencaoyuan112007@gmail.com";

export interface SurveyRecord {
  created_at: string;
  user_id: string;
  email: string | null;
  name: string | null;
  lang: string;
  answers: SurveyAnswers;
  rating: number;
  comment: string;
}
export interface BugRecord {
  created_at: string;
  user_id: string;
  email: string | null;
  name: string | null;
  idiom_id: string | null;
  hanzi: string | null;
  content: string;
}

const fmt = (iso: string) => new Date(iso).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });

function styleSheet(ws: ExcelJS.Worksheet) {
  const head = ws.getRow(1);
  head.font = { bold: true, color: { argb: "FFFFFFFF" } };
  head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0B3D91" } };
  head.alignment = { vertical: "middle", wrapText: true };
  head.height = 28;
  ws.views = [{ state: "frozen", ySplit: 1 }];
  ws.eachRow((row, i) => {
    row.eachCell((c) => {
      c.border = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };
      if (i > 1) c.alignment = { vertical: "top", wrapText: true };
    });
  });
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columnCount } };
}

export async function surveyWorkbook(rows: SurveyRecord[]) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "成语之洋 · Chengyu Ocean";
  const ws = wb.addWorksheet("Y kien nguoi dung");
  ws.columns = [
    { header: "STT", key: "stt", width: 6 },
    { header: "Thời gian (giờ VN)", key: "time", width: 20 },
    { header: "Email", key: "email", width: 28 },
    { header: "Tên hiển thị", key: "name", width: 18 },
    { header: "Ngôn ngữ giao diện", key: "lang", width: 10 },
    ...SURVEY.map((q) => ({ header: q.vi, key: q.id, width: 26 })),
    { header: "Đánh giá (1–5 sao)", key: "rating", width: 12 },
    { header: "Góp ý", key: "comment", width: 50 },
  ];
  rows.forEach((r, i) =>
    ws.addRow({
      stt: i + 1,
      time: fmt(r.created_at),
      email: r.email || "",
      name: r.name || "",
      lang: r.lang === "zh" ? "中文" : "Tiếng Việt",
      ...Object.fromEntries(SURVEY.map((q) => [q.id, q.options[r.answers?.[q.id]]?.vi ?? ""])),
      rating: r.rating ? `${r.rating} ★` : "",
      comment: r.comment || "",
    })
  );
  styleSheet(ws);
  // trang tổng hợp
  const sum = wb.addWorksheet("Tong hop");
  sum.columns = [
    { header: "Câu hỏi / Lựa chọn", key: "k", width: 48 },
    { header: "Số lượt", key: "n", width: 10 },
  ];
  const rated = rows.filter((r) => r.rating);
  sum.addRow({ k: "Tổng số phản hồi", n: rows.length });
  sum.addRow({ k: "Điểm sao trung bình", n: rated.length ? Number((rated.reduce((a, r) => a + r.rating, 0) / rated.length).toFixed(2)) : 0 });
  for (const q of SURVEY) {
    sum.addRow({ k: q.vi, n: "" }).font = { bold: true };
    q.options.forEach((o, oi) => sum.addRow({ k: `   • ${o.vi}`, n: rows.filter((r) => r.answers?.[q.id] === oi).length }));
  }
  styleSheet(sum);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function bugWorkbook(rows: BugRecord[]) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "成语之洋 · Chengyu Ocean";
  const ws = wb.addWorksheet("Bao loi");
  ws.columns = [
    { header: "STT", key: "stt", width: 6 },
    { header: "Thời gian (giờ VN)", key: "time", width: 20 },
    { header: "Thành ngữ", key: "hanzi", width: 16 },
    { header: "ID thành ngữ", key: "idiom_id", width: 38 },
    { header: "Nội dung báo lỗi", key: "content", width: 60 },
    { header: "Email người báo", key: "email", width: 28 },
    { header: "Tên hiển thị", key: "name", width: 18 },
  ];
  rows.forEach((r, i) => ws.addRow({ stt: i + 1, time: fmt(r.created_at), hanzi: r.hanzi || "", idiom_id: r.idiom_id || "", content: r.content, email: r.email || "", name: r.name || "" }));
  styleSheet(ws);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Lưu bản Excel mới nhất vào kho (để nhóm tải lại bất cứ lúc nào) */
async function keepLatest(name: string, buf: Buffer) {
  const admin = createAdminClient();
  if (!admin) return;
  await admin.storage
    .from("app-data")
    .upload(`exports/${name}`, buf, { upsert: true, contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
    .catch(() => {});
}

async function mail(subject: string, html: string, filename: string, buf: Buffer): Promise<boolean> {
  const pass = process.env.GMAIL_APP_PASSWORD;
  const user = process.env.GMAIL_USER || "chencaoyuan112007@gmail.com";
  if (!pass) {
    console.warn("[reports] chưa có GMAIL_APP_PASSWORD -> bỏ qua gửi email (dữ liệu vẫn được lưu)");
    return false;
  }
  const tx = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass: pass.replace(/\s+/g, "") } });
  await tx.sendMail({
    from: `"成语之洋 Chengyu Ocean" <${user}>`,
    to: REPORT_TO,
    subject,
    html,
    attachments: [{ filename, content: buf }],
  });
  return true;
}

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);

export async function submitSurvey(r: SurveyRecord) {
  await appendRecord("feedback/surveys", r as unknown as Record<string, unknown>);
  const rows = (await listRecords<SurveyRecord>("feedback/surveys")).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const buf = await surveyWorkbook(rows);
  const name = "Y_kien_nguoi_dung.xlsx";
  await keepLatest(name, buf);
  const lines = SURVEY.map((q) => `<li><b>${esc(q.vi)}</b> ${esc(q.options[r.answers?.[q.id]]?.vi ?? "—")}</li>`).join("");
  const sent = await mail(
    `[Chengyu Ocean] Ý kiến mới ${r.rating ? `(${r.rating}★)` : ""} — tổng ${rows.length} phản hồi`,
    `<p>Có ý kiến mới từ <b>${esc(r.email || r.user_id)}</b> lúc ${fmt(r.created_at)}.</p><ul>${lines}<li><b>Đánh giá:</b> ${r.rating || "—"} ★</li><li><b>Góp ý:</b> ${esc(r.comment || "—")}</li></ul><p>File Excel đính kèm chứa <b>toàn bộ ${rows.length}</b> ý kiến (đã cập nhật).</p>`,
    name,
    buf
  ).catch((e) => {
    console.error("[reports] gửi mail ý kiến lỗi:", (e as Error).message);
    return false;
  });
  return { total: rows.length, emailed: sent };
}

export async function submitBug(r: BugRecord) {
  await appendRecord("feedback/bugs", r as unknown as Record<string, unknown>);
  const rows = (await listRecords<BugRecord>("feedback/bugs")).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const buf = await bugWorkbook(rows);
  const name = "Bao_loi_thanh_ngu.xlsx";
  await keepLatest(name, buf);
  const sent = await mail(
    `[Chengyu Ocean] Báo lỗi thành ngữ ${r.hanzi || ""} — tổng ${rows.length} báo lỗi`,
    `<p>Báo lỗi mới cho thành ngữ <b>${esc(r.hanzi || "?")}</b> từ <b>${esc(r.email || r.user_id)}</b> lúc ${fmt(r.created_at)}:</p><blockquote>${esc(r.content)}</blockquote><p>File Excel đính kèm chứa <b>toàn bộ ${rows.length}</b> báo lỗi (đã cập nhật).</p>`,
    name,
    buf
  ).catch((e) => {
    console.error("[reports] gửi mail báo lỗi lỗi:", (e as Error).message);
    return false;
  });
  return { total: rows.length, emailed: sent };
}
