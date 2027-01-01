const ACCENTS = /[\u0300-\u036f\u064b-\u065f]/g;
const PLAIN: Record<string, string> = { Ø: "O", Ł: "L", Đ: "D", "’": "'" };

export const simplify = (text: string): string =>
  text
    .normalize("NFKD")
    .replace(ACCENTS, "")
    .toUpperCase()
    .replace(/[ØŁĐ’]/g, (character) => PLAIN[character]!);

export function searchFor(search: string): (text: string) => boolean {
  const words = simplify(search).split(/\s+/).filter(Boolean);
  if (words.length === 0) return () => true;
  return (text) => {
    const simple = simplify(text);
    return words.every((word) => simple.includes(word));
  };
}

export const setTicked = (ticked: string[], id: string, on: boolean): string[] =>
  on ? [...ticked, id] : ticked.filter((other) => other !== id);

export function toggleShown(ticked: string[], shown: string[]): string[] {
  const hidden = ticked.filter((id) => !shown.includes(id));
  return hidden.length === ticked.length ? [...ticked, ...shown] : hidden;
}
