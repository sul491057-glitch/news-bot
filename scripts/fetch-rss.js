import Parser from "rss-parser";
import https from "https";
import http from "http";
import fetch from "node-fetch";
import * as cheerio from "cheerio";

// 创建自定义 Agent，禁用 keep-alive，确保连接立即关闭
const httpsAgent = new https.Agent({
  keepAlive: false
});

const httpAgent = new http.Agent({
  keepAlive: false
});

// 创建一个通用的 parser，使用 HTTPS agent（大多数 RSS 都是 HTTPS）
const defaultParser = new Parser({
  timeout: 10000,
  headers: {
    "User-Agent": "news-bot/1.0",
    "Connection": "close"  // 显式关闭连接
  },
  requestOptions: {
    agent: httpsAgent  // 默认使用 HTTPS agent
  }
});

/**
 * 根据 URL 协议创建合适的 parser
 */
function createParser(url) {
  try {
    const protocol = new URL(url).protocol;
    
    // 如果已经是 HTTPS，使用默认 parser
    if (protocol === 'https:') {
      return defaultParser;
    }
    
    // 如果是 HTTP，创建新的 parser 使用 HTTP agent
    return new Parser({
      timeout: 10000,
      headers: {
        "User-Agent": "news-bot/1.0",
        "Connection": "close"
      },
      requestOptions: {
        agent: httpAgent
      }
    });
  } catch (e) {
    // URL 解析失败，使用默认 parser
    return defaultParser;
  }
}

export async function fetchRSS(url) {
  try {
    // 根据 URL 协议选择合适的 parser
    const parser = createParser(url);
    return await parser.parseURL(url);
  } catch (e) {
    console.error(`RSS fetch failed: ${url}`, e.message);
    return null;
  }
}

/**
 * 解析 Google Antigravity 更新日志 HTML 页面，返回与 RSS 兼容的结构
 */
export async function fetchAntigravityChangelog(url) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "news-bot/1.0" }
    });
    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const html = await res.text();
    const $ = cheerio.load(html);
    const baseUrl = url.replace(/#.*$/, "");
    const items = [];

    $("article.release-entry").slice(0, 5).each((_, el) => {
      const $el = $(el);
      const id = $el.attr("id") || "";
      const version = $el.find(".rn-version-heading").first().text().replace(/\s+/g, " ").trim();
      const colText = $el.find(".rn-version-col").first().text().replace(/\s+/g, " ").trim();
      const date = colText
        .replace(version, "")
        .replace(/Latest/i, "")
        .trim();

      const $card = $el.find(".rn-card").first();
      const headline = $card.find("h2, h3, h4").first().text().replace(/\s+/g, " ").trim();
      const summary = $card.text().replace(/\s+/g, " ").trim();
      const snippet = headline && summary.startsWith(headline)
        ? summary.slice(headline.length).trim()
        : summary;

      const titleParts = [`Antigravity ${version || "Release"}`];
      if (date) titleParts.push(`(${date})`);
      if (headline) titleParts.push(`- ${headline}`);

      items.push({
        title: titleParts.join(" "),
        link: id ? `${baseUrl}#${id}` : baseUrl,
        contentSnippet: snippet.slice(0, 800)
      });
    });

    return {
      title: "Google Antigravity Changelog",
      items
    };
  } catch (e) {
    console.error(`Antigravity changelog fetch failed: ${url}`, e.message);
    return null;
  }
}

