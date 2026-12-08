// 白名单：允许抓取全文的站点
const FULLTEXT_WHITELIST = [
  "research.google",
  "github.blog",
  "blog.rust-lang.org"
];

// 检查URL是否在白名单中
export function canFetchFullText(url) {
  return FULLTEXT_WHITELIST.some(domain => url.includes(domain));
}

// 检查是否是arXiv源
export function isArxivSource(sourceName) {
  return sourceName && sourceName.toLowerCase().includes('arxiv');
}

export const SOURCES = [
  {
    category: "Google Antigravity 官方动态",
    sources: [
      { name: "Antigravity Changelog", url: "https://antigravity.google/docs/changelog/", type: "antigravity-changelog" },
      { name: "Antigravity Blog", url: "https://antigravity.google/blog/rss.xml", type: "blog" }
    ]
  },
  {
    category: "Google AI & 开发者生态",
    sources: [
      { name: "DeepMind", url: "https://deepmind.google/rss.xml", type: "blog" },
      { name: "Google Research", url: "https://research.google/blog/rss", type: "blog" },
      { name: "Google AI Blog", url: "https://blog.google/technology/ai/rss/", type: "blog" },
      { name: "Google Developers Blog", url: "https://developers.googleblog.com/rss/", type: "blog" }
    ]
  },
  {
    category: "AI / LLM",
    sources: [
      { name: "arXiv cs.AI", url: "https://export.arxiv.org/rss/cs.AI", type: "arxiv" },
      { name: "arXiv cs.LG", url: "https://export.arxiv.org/rss/cs.LG", type: "arxiv" },
      { name: "OpenAI Blog", url: "https://openai.com/blog/rss.xml", type: "blog" },
      { name: "Anthropic News", url: "https://raw.githubusercontent.com/Olshansk/rss-feeds/main/feeds/feed_anthropic_news.xml", type: "blog" },
      { name: "Anthropic Research", url: "https://raw.githubusercontent.com/Olshansk/rss-feeds/main/feeds/feed_anthropic_research.xml", type: "blog" },
      { name: "Hugging Face Blog", url: "https://huggingface.co/blog/feed.xml", type: "blog" }
    ]
  },
  {
    category: "Agent / 智能体",
    sources: [
      { name: "Google News - AI Agents", url: "https://news.google.com/rss/search?q=AI+agents+research", type: "news" }
    ]
  },
  {
    category: "RAG / 检索增强生成",
    sources: [
      { name: "arXiv cs.IR", url: "https://export.arxiv.org/rss/cs.IR", type: "arxiv" },
      { name: "Google News - RAG", url: "https://news.google.com/rss/search?q=RAG+retrieval+augmented+generation", type: "news" }
    ]
  },
  {
    category: "LLM / 大语言模型",
    sources: [
      { name: "arXiv cs.CL", url: "https://export.arxiv.org/rss/cs.CL", type: "arxiv" },
      { name: "Google News - LLM", url: "https://news.google.com/rss/search?q=large+language+model+research", type: "news" }
    ]
  },
  {
    category: "GitHub 热门开源",
    sources: [
      { name: "GitHub Trending (All)", url: "https://mshibanami.github.io/GitHubTrendingRSS/daily/all.xml", type: "blog" },
      { name: "GitHub Trending (Python)", url: "https://mshibanami.github.io/GitHubTrendingRSS/daily/python.xml", type: "blog" }
    ]
  },
  {
    category: "计算机科学 / 软件工程",
    sources: [
      { name: "arXiv cs.SE", url: "https://export.arxiv.org/rss/cs.SE", type: "arxiv" },
      { name: "arXiv cs.DC", url: "https://export.arxiv.org/rss/cs.DC", type: "arxiv" },
      { name: "GitHub Blog", url: "https://github.blog/rss", type: "blog" },
      { name: "Rust Blog", url: "https://blog.rust-lang.org/feed.xml", type: "blog" },
      { name: "Hacker News", url: "https://hnrss.org/frontpage", type: "news" }
    ]
  }
];
