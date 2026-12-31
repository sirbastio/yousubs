const PARTS = /ytSpecButtonShapeNext|ytChipShape|contribYtLightShape/;

// A media query stays around the rules it is about.
export function partRules(rules: Iterable<CSSRule>): string[] {
  return [...rules].flatMap((rule) => {
    const { selectorText, cssRules, media } = rule as CSSStyleRule & CSSMediaRule;
    if (selectorText !== undefined) return PARTS.test(selectorText) ? [rule.cssText] : [];
    const inside = media && cssRules ? partRules(cssRules) : [];
    return inside.length > 0 ? [`@media ${media.mediaText} { ${inside.join("\n")} }`] : [];
  });
}

export const youTubeStyles = new CSSStyleSheet();
let sheetsRead = 0;

// YouTube adds styles as it needs them.
export function readYouTubeStyles(): void {
  const sheets = [...document.styleSheets, ...document.adoptedStyleSheets];
  if (sheets.length === sheetsRead) return;
  sheetsRead = sheets.length;
  const rules = sheets.flatMap((sheet) => {
    try {
      return partRules(sheet.cssRules);
    } catch {
      return []; // Chrome keeps a sheet from another site closed.
    }
  });
  if (rules.length > 0) youTubeStyles.replaceSync([...new Set(rules)].join("\n"));
}
