// Arabic display layer. Screens are written in English; when Arabic is chosen, the text on
// screen is swapped using the phrase book in ar.ts. Nothing is sent anywhere: it works offline and costs nothing to run.
import { AR, AR_PATTERNS } from "./ar";

export type Lang = "en" | "ar";

const NUM = /\d+(?:[.,]\d+)*/g;
const compiled = AR_PATTERNS.map(([k, v]) => [new RegExp(`^${k.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{\}/g, "(.*?)")}$`), v] as const);
const cache = new Map<string, string | null>();

function lookup(core: string): string | null {
  const exact = AR[core];
  if (exact !== undefined) return exact;
  const nums: string[] = [];
  const key = core.replace(NUM, (n) => (nums.push(n), "#"));
  const tpl = nums.length ? AR[key] : undefined;
  if (tpl !== undefined) {
    let i = 0;
    return tpl.replace(/#/g, () => nums[i++] ?? "");
  }
  for (const [re, out] of compiled) {
    const m = re.exec(core);
    if (m) return out.replace(/\{(\d)\}/g, (_, d: string) => toArabic(m[Number(d)] ?? ""));
  }
  return null;
}

/** English phrase in, Arabic out; anything the phrase book does not know comes back unchanged. */
export function toArabic(input: string): string {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(input);
  const core = (m?.[2] ?? "").replace(/\s+/g, " ");
  if (!core || !/[A-Za-z]/.test(core)) return input;
  let out = cache.get(core);
  if (out === undefined) {
    out = lookup(core);
    if (cache.size < 4000) cache.set(core, out);
  }
  return out == null ? input : `${m?.[1] ?? ""}${out}${m?.[3] ?? ""}`;
}

// ----- On-screen swap (browser only) -----
interface Rec { src: string; out: string }
const ATTRS = ["placeholder", "aria-label", "title", "alt"] as const;
const texts = new WeakMap<Node, Rec>();
const attrs = new WeakMap<Element, Partial<Record<string, Rec>>>();
let observer: MutationObserver | null = null;

const skip = (el: Element | null) => !!el?.closest("script,style,textarea,[data-keep]");

function swapText(n: Node) {
  const cur = n.nodeValue ?? "";
  const rec = texts.get(n);
  if (rec && rec.out === cur) return;
  if (skip(n.parentElement)) return;
  const out = toArabic(cur);
  texts.set(n, { src: cur, out });
  if (out !== cur) n.nodeValue = out;
}

function swapAttrs(el: Element) {
  if (skip(el)) return;
  for (const a of ATTRS) {
    const cur = el.getAttribute(a);
    if (cur == null) continue;
    const map = attrs.get(el) ?? {};
    if (map[a]?.out === cur) continue;
    const out = toArabic(cur);
    map[a] = { src: cur, out };
    attrs.set(el, map);
    if (out !== cur) el.setAttribute(a, out);
  }
}

function walk(root: Node, restore: boolean) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n: Node | null = root; n; n = w.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) {
      if (!restore) swapText(n);
      else {
        const rec = texts.get(n);
        if (rec && n.nodeValue === rec.out) n.nodeValue = rec.src;
        texts.delete(n);
      }
    } else if (n.nodeType === Node.ELEMENT_NODE) {
      const el = n as Element;
      if (!restore) swapAttrs(el);
      else {
        const map = attrs.get(el);
        if (map) for (const [a, rec] of Object.entries(map)) if (rec && el.getAttribute(a) === rec.out) el.setAttribute(a, rec.src);
        attrs.delete(el);
      }
    }
  }
}

/** Switches the whole screen between English and Arabic (right-to-left). */
export function applyLang(lang: Lang) {
  const html = document.documentElement;
  html.lang = lang;
  html.dir = lang === "ar" ? "rtl" : "ltr";
  if (lang === "en") {
    if (!observer) return;
    observer.disconnect();
    observer = null;
    walk(document.body, true);
    return;
  }
  if (observer) return;
  walk(document.body, false);
  observer = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === "characterData") swapText(m.target);
      else if (m.type === "attributes") swapAttrs(m.target as Element);
      else m.addedNodes.forEach((n) => walk(n, false));
    }
  });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
}
