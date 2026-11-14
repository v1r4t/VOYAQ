import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "../route";

const RSS_XML = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <item>
    <title>Goa tourism &amp; travel hits record high</title>
    <link>https://www.example.com/story</link>
    <pubDate>Fri, 15 Aug 2026 10:00:00 GMT</pubDate>
    <description><![CDATA[<p>Tourism in Goa &amp; travel grows.</p>]]></description>
  </item>
</channel></rss>`;

function makeRequest(state: string | null) {
  const url = state ? `https://voyaq.app/api/news?state=${encodeURIComponent(state)}` : "https://voyaq.app/api/news";
  return new NextRequest(url);
}

describe("GET /api/news", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns an empty list when no state is given", async () => {
    const res = await GET(makeRequest(null));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ articles: [] });
  });

  it("returns 502 with empty articles when the feed fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 500 }),
    );
    const res = await GET(makeRequest("Goa"));
    expect(res.status).toBe(502);
    await expect(res.json()).resolves.toEqual({ articles: [] });
  });

  it("parses the RSS feed into articles", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, status: 200, text: async () => RSS_XML }),
    );
    const res = await GET(makeRequest("Goa"));
    expect(res.status).toBe(200);
    const { articles } = await res.json();
    expect(articles).toHaveLength(1);
    expect(articles[0]).toMatchObject({
      title: "Goa tourism & travel hits record high",
      source: "example.com",
      url: "https://www.example.com/story",
    });
  });

  it("caches by state so a repeat request does not re-fetch", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue({ ok: true, status: 200, text: async () => RSS_XML });
    vi.stubGlobal("fetch", fetchMock);

    await GET(makeRequest("CacheTest"));
    const second = await GET(makeRequest("CacheTest"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await expect(second.json()).resolves.toMatchObject({ articles: [{ title: expect.stringContaining("Goa") }] });
  });

  it("cleans Google News markup and uses the publisher name", async () => {
    const googleXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <item>
    <title>Goa travel &amp; tourism grows</title>
    <link>https://news.google.com/rss/articles/abc123</link>
    <pubDate>Fri, 15 Aug 2026 10:00:00 GMT</pubDate>
    <description>&lt;a href="https://news.google.com/rss/articles/abc123"&gt;Goa travel &amp;amp; tourism grows&lt;/a&gt;&amp;nbsp;&amp;nbsp;&lt;font color="#6f6f6f"&gt;The Goan&lt;/font&gt;</description>
    <source url="https://www.thegoan.net">The Goan</source>
  </item>
</channel></rss>`;

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, status: 200, text: async () => googleXml }),
    );

    const res = await GET(makeRequest("CleanMarkupTest"));
    expect(res.status).toBe(200);
    const { articles } = await res.json();
    expect(articles).toHaveLength(1);
    expect(articles[0]).toMatchObject({
      title: "Goa travel & tourism grows",
      source: "The Goan",
      url: "https://news.google.com/rss/articles/abc123",
    });
    expect(articles[0].snippet).toBe("The Goan");
    expect(articles[0].snippet).not.toContain("http");
  });
});