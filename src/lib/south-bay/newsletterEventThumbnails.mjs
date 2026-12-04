import { eventThumbnailUrl } from "./eventThumbnail.mjs";

const IMAGE_OR_RAW_TEXT = /<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>|<img\b(?:[^<>"']|"[^"]*"|'[^']*')*>/gi;
const ATTRIBUTE = /\s+([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;

function attrValue(attribute) {
  return attribute?.[2] ?? attribute?.[3] ?? attribute?.[4];
}

function escapeAttribute(value) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

/** Adapt the event-list rows from the sent template for the archive response. */
export function rewriteNewsletterEventThumbnails(html) {
  return html.replace(IMAGE_OR_RAW_TEXT, (tag) => {
    if (!/^<img\b/i.test(tag)) return tag;
    const attrs = new Map([...tag.matchAll(ATTRIBUTE)].map((match) => [match[1].toLowerCase(), match]));
    // The newsletter's event-list images are 72x72. The issue poster, linked
    // event features, brand avatar, openings and conversation have other sizes.
    if (attrValue(attrs.get("width")) !== "72" || attrValue(attrs.get("height")) !== "72" || attrs.has("srcset")) return tag;
    const src = attrs.get("src");
    if (!src) return tag;
    const original = attrValue(src).replace(/&(?:amp|#0*38|#x0*26);/gi, "&");
    const thumbnail = eventThumbnailUrl(original);
    if (!thumbnail) return tag;
    const replacement = ` src="${escapeAttribute(thumbnail)}" data-sbt-original-src="${escapeAttribute(original)}"`;
    const loading = attrs.has("loading") ? "" : ' loading="lazy"';
    const decoding = attrs.has("decoding") ? "" : ' decoding="async"';
    const close = tag.endsWith("/>") ? "/>" : ">";
    return tag.slice(0, src.index) + replacement + tag.slice(src.index + src[0].length, -close.length) + loading + decoding + close;
  });
}
