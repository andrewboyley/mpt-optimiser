// WCAG 2.2 AAA text contrast (1.4.6): 7:1 normal text, 4.5:1 large (>=24px, or >=18.66px bold).
// Disabled controls are exempt. Returns every visible text node below its threshold.
export async function lowContrastText(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400); // let Carbon's colour transitions settle
  return page.evaluate(() => {
    const canvas = document
      .createElement("canvas")
      .getContext("2d", { willReadFrequently: true });
    canvas.canvas.width = canvas.canvas.height = 1;
    const rgba = (css) => {
      canvas.clearRect(0, 0, 1, 1);
      canvas.fillStyle = "#000";
      canvas.fillStyle = css;
      canvas.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
      return [r, g, b, a / 255];
    };
    const over = ([r, g, b, a], [br, bg, bb]) => [
      r * a + br * (1 - a),
      g * a + bg * (1 - a),
      b * a + bb * (1 - a),
    ];
    const lum = (c) => {
      const [r, g, b] = c.map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a, b) => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    const isSvg = (el) => el instanceof SVGElement;
    const paint = (el) => {
      const s = getComputedStyle(el);
      const css = isSvg(el) ? s.fill : s.backgroundColor;
      if (!css || css === "none") return null;
      const c = rgba(css);
      c[3] *= isSvg(el) ? parseFloat(s.fillOpacity) : 1;
      return c.concat(parseFloat(s.opacity));
    };
    const offenders = [];
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    );
    for (let node; (node = walker.nextNode());) {
      const el = node.parentElement;
      if (
        !node.textContent.trim() ||
        el.closest("script, style, title, [hidden]")
      )
        continue;
      if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }))
        continue;
      if (el.closest("[disabled], [aria-disabled=true], .bx--btn--disabled"))
        continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const rect = range.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      const svg = isSvg(el);
      if (svg) el.scrollIntoView({ block: "center", inline: "center" });
      const s = getComputedStyle(el);
      let fg = rgba(svg ? s.fill : s.color);
      let fgOpacity = 1;
      for (let e = el; e; e = e.parentElement)
        fgOpacity *= parseFloat(getComputedStyle(e).opacity);
      fg[3] *= fgOpacity;
      let bg = [255, 255, 255];
      const behind = [];
      if (svg) {
        const r = el.getBoundingClientRect();
        behind.push(
          ...document
            .elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2)
            .filter(
              (e) =>
                e !== el &&
                !el.contains(e) &&
                !/^(svg|g|line|polyline|text|tspan)$/i.test(e.tagName),
            ),
        );
      }
      for (let e = el; e; e = e.parentElement)
        if (!svg || !isSvg(e)) behind.push(e);
      const stack = [];
      for (const e of behind) {
        const p = paint(e);
        if (!p) continue;
        stack.push(p);
        if (p[3] * p[4] >= 1) break;
      }
      for (const p of stack.reverse())
        bg = over([p[0], p[1], p[2], p[3] * p[4]], bg);
      const size = parseFloat(s.fontSize) * (svg ? el.getScreenCTM().a : 1);
      const large =
        size >= 24 || (size >= 18.66 && parseInt(s.fontWeight) >= 700);
      const need = large ? 4.5 : 7;
      const got = ratio(over(fg, bg), bg);
      if (got < need)
        offenders.push({
          text: node.textContent.trim().slice(0, 40),
          got: +got.toFixed(2),
          need,
          fg: svg ? s.fill : s.color,
          bg: bg.map(Math.round).join(","),
          el: `${el.tagName.toLowerCase()}${el.getAttribute("class") ? "." + el.getAttribute("class").trim().split(/\s+/).join(".") : ""}`,
        });
    }
    return offenders;
  });
}

export const assertAAA = async (page, label) => {
  const found = await lowContrastText(page);
  if (!found.length) return;
  const rows = found.map(
    (o) => `  ${o.got}<${o.need} "${o.text}" ${o.fg} on rgb(${o.bg}) ${o.el}`,
  );
  throw new Error(
    `${found.length} text nodes below AAA at ${label}:\n${rows.join("\n")}`,
  );
};
