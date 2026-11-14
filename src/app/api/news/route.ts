import { NextRequest, NextResponse } from "next/server";
import { memo } from "@/lib/cache";

const NEWS_URL = "https://news.google.com/rss/search";
const TTL = 15 * 60 * 1000;

export interface NewsArticle {
  title: string;
  source: string;
  url: string;
  publishedAt: string;
  snippet: string;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) =>
      String.fromCharCode(parseInt(n, 16)),
    )
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** Strips CDATA wrappers, decodes entities, then removes the HTML that Google
 * News puts inside <description> so raw markup/URLs never reach the UI. */
function cleanDescription(raw: string, title: string): string {
  const withoutCdata = raw.replace(/<!\[CDATA\[|\]\]>/g, "");
  const decoded = decodeEntities(withoutCdata);
  let text = decodeEntities(decoded.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

  // Google News repeats the headline inside the description; drop the duplicate.
  if (title && text.toLowerCase().startsWith(title.toLowerCase())) {
    text = text
      .slice(title.length)
      .replace(/^[\s\-–—|·:]+/, "")
      .trim();
  }

  return text;
}

function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

async function fetchNews(state: string): Promise<NewsArticle[]> {
  const q = encodeURIComponent(`${state} India travel tourism`);
  const res = await fetch(
    `${NEWS_URL}?q=${q}&hl=en-IN&gl=IN&ceid=IN:en`,
    { cache: "no-store" },
  );

  if (!res.ok) {
    throw new Error(`News feed responded ${res.status}`);
  }

  const xml = await res.text();
  const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
  const articles: NewsArticle[] = [];
  let match: RegExpExecArray | null;
  while ((match = itemRegex.exec(xml)) !== null) {
    const item = match[1];
    const title = item.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "";
    const link = item.match(/<link>([\s\S]*?)<\/link>/)?.[1] ?? "";
    const pubDate = item.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] ?? "";
    const sourceTag = item.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1];
    const description = item.match(/<description>([\s\S]*?)<\/description>/)?.[1] ?? "";

    if (title && link) {
      const cleanTitle = decodeEntities(title).trim();
      const publisher = sourceTag ? decodeEntities(sourceTag).trim() : "";
      articles.push({
        title: cleanTitle,
        source: publisher || hostnameOf(link),
        url: decodeEntities(link).trim(),
        publishedAt: pubDate,
        snippet: cleanDescription(description, cleanTitle).substring(0, 150),
      });
    }
  }

  return articles.slice(0, 10);
}

export async function GET(request: NextRequest) {
  const state = request.nextUrl.searchParams.get("state")?.trim();
  if (!state) {
    return NextResponse.json({ articles: [] });
  }

  try {
    const articles = await memo(`news:${state}`, TTL, () => fetchNews(state));
    return NextResponse.json({ articles });
  } catch {
    return NextResponse.json({ articles: [] }, { status: 502 });
  }
}