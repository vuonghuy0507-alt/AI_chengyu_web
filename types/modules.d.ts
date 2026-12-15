declare module "hanviet-pinyin-words" {
  export function getHanviet(word: string, pinyins: string[]): string;
  export const hanvietData: Record<string, unknown>;
}
