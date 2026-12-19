import { NextResponse } from "next/server";
import { errorJson, isResponse, requireUser } from "@/lib/api";
import { ensureHanviet, hanvietOf } from "@/lib/hanviet";
import { createDeck, deckItems, decksOf, deleteDeck, listDecks, removeEverywhere, renameDeck, savedIdsOf, setInDeck, setManyInDeck } from "@/lib/flashdata";

/** Bộ thẻ của người dùng: danh sách / thẻ trong bộ / các bộ chứa một thành ngữ */
export async function GET(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const u = new URL(req.url);
  try {
    const id = u.searchParams.get("id");
    if (id) {
      const rows = await deckItems(user.id, id);
      await ensureHanviet(rows);
      return NextResponse.json({ items: rows.map((i) => ({ ...i, hanviet: hanvietOf(i.hanzi, i.pinyin) })) });
    }
    if (u.searchParams.get("saved")) return NextResponse.json({ ids: await savedIdsOf(user.id) });
    const of = u.searchParams.get("of");
    const decks = await listDecks(user.id);
    return NextResponse.json({ decks, in: of ? await decksOf(user.id, of) : [] });
  } catch (e) {
    console.error("[decks]", (e as Error).message);
    return errorJson("Không tải được bộ thẻ");
  }
}

type Body = { action?: string; name?: string; deckId?: string; idiomId?: string; ids?: string[]; topic?: string };

export async function POST(req: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  const b = (await req.json().catch(() => ({}))) as Body;
  try {
    switch (b.action) {
      case "create": {
        const d = await createDeck(user.id, String(b.name || ""), (b.ids || []).map(String).slice(0, 200), b.topic);
        if (b.idiomId) await setInDeck(user.id, d.id, String(b.idiomId), true);
        return NextResponse.json({ deck: { id: d.id, name: d.name } });
      }
      case "rename":
        await renameDeck(user.id, String(b.deckId), String(b.name || ""));
        break;
      case "delete":
        await deleteDeck(user.id, String(b.deckId));
        break;
      case "add":
      case "remove":
        if (!b.deckId || !b.idiomId) return errorJson("thiếu dữ liệu", 400);
        await setInDeck(user.id, String(b.deckId), String(b.idiomId), b.action === "add");
        break;
      case "addMany":
      case "removeMany": {
        const ids = (b.ids || []).map(String).slice(0, 500);
        if (!ids.length) return errorJson("thiếu dữ liệu", 400);
        const n = await setManyInDeck(user.id, String(b.deckId || "default"), ids, b.action === "addMany");
        return NextResponse.json({ ok: true, n });
      }
      case "removeAll":
        if (!b.idiomId) return errorJson("thiếu dữ liệu", 400);
        await removeEverywhere(user.id, String(b.idiomId));
        break;
      default:
        return errorJson("action", 400);
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[decks]", (e as Error).message);
    return errorJson("Không lưu được bộ thẻ");
  }
}
