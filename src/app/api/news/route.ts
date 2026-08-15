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
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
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
    const title = item.match(/<title>(.*?)<\/title>/)?.[1] ?? "";
    const link = item.match(/<link>(.*?)<\/link>/)?.[1] ?? "";
    const pubDate = item.match(/<pubDate>(.*?)<\/pubDate>/)?.[1] ?? "";
    const desc = item.replace(/<[^>]+>/g, "").substring(0, 200).trim();
    if (title && link) {
      articles.push({
        title: decodeEntities(title),
        source: link ? new URL(link).hostname.replace("www.", "") : "",
        url: decodeEntities(link),
        publishedAt: pubDate,
        snippet: decodeEntities(desc).substring(0, 150),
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