import assert from "node:assert/strict";
import test from "node:test";

import { hasSitemapTarget, parsePage } from "./audit.mjs";

test("a filter link and search snippet use decoded HTML characters once", () => {
  const page = parsePage(`<title>A &amp; B&#39;s</title>
    <meta name="description" content="Children&#x27;s books &amp; music">
    <a href="/camps?term=breaks&amp;city=campbell">Campbell</a>`, "https://southbaytoday.org/");
  assert.equal(page.title, "A & B's");
  assert.equal(page.description, "Children's books & music");
  assert.deepEqual(page.links, ["https://southbaytoday.org/camps?term=breaks&city=campbell"]);
});

test("only a verified sitemap destination or same-path canonical covers a linked filter", () => {
  const site = "https://southbaytoday.org";
  const listed = new Set([site, site + "/camps", site + "/newsletters/2026-12-14"]);
  const check = (path, href, status = 200) => hasSitemapTarget({
    url: site + path, status, body: href ? `<link rel="canonical" href="${href}">` : "",
  }, listed);
  assert.equal(check("/newsletters/2026-12-14"), true);
  assert.equal(check("/newsletters/latest"), false);
  assert.equal(check("/?city=campbell", site), true);
  assert.equal(check("/camps?term=breaks", "/camps"), true);
  assert.equal(check("/camps?term=breaks"), false);
  assert.equal(check("/camps?term=breaks", "/camps?term=breaks"), false);
  assert.equal(check("/other?term=breaks", "/camps"), false);
  assert.equal(check("/camps?term=breaks", "https://example.com/camps"), false);
  assert.equal(check("/camps?term=breaks", "/camps", 404), false);
});

test("metadata extraction keeps greater-than signs inside quoted attributes", () => {
  const description =
    "2026-27 Taemin World Tour <LiMiNaL> in San Jose on Monday, October 12, 2026.";
  const html = `<!doctype html>
    <html lang="en">
      <head>
        <title>Taemin &lt;LiMiNaL&gt; — South Bay Today</title>
        <meta name="description" content="${description}">
        <meta property="og:title" content="Taemin <LiMiNaL> — South Bay Today">
        <meta property="og:image" content="https://southbaytoday.org/images/taemin.jpg">
        <link rel="canonical" href="https://southbaytoday.org/event/taemin">
      </head>
      <body><h1>Taemin &lt;LiMiNaL&gt;</h1></body>
    </html>`;

  const page = parsePage(html, "https://southbaytoday.org/event/taemin");

  assert.equal(page.description, description);
  assert.equal(page.ogTitle, "Taemin <LiMiNaL> — South Bay Today");
  assert.equal(page.canonical, "https://southbaytoday.org/event/taemin");
});
