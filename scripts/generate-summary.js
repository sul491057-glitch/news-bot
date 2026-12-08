import OpenAI from "openai";

const DEEPSEEK_API_URL = "https://api.deepseek.com";
const SILICONFLOW_API_URL = "https://api.siliconflow.cn/v1";

/**
 * 解析 LLM 配置：优先使用 DEEPSEEK_API_KEY，其次兼容 LLM_API_KEY / SILICONFLOW_API_KEY
 */
function resolveLLMConfig() {
  if (process.env.DEEPSEEK_API_KEY) {
    return {
      apiKey: process.env.DEEPSEEK_API_KEY,
      baseURL: process.env.LLM_BASE_URL || DEEPSEEK_API_URL,
      model: process.env.LLM_MODEL || "deepseek-chat",
      isSiliconFlow: false,
    };
  }
  if (process.env.LLM_API_KEY) {
    const baseURL = process.env.LLM_BASE_URL || DEEPSEEK_API_URL;
    return {
      apiKey: process.env.LLM_API_KEY,
      baseURL,
      model: process.env.LLM_MODEL || "deepseek-chat",
      isSiliconFlow: baseURL.includes("siliconflow"),
    };
  }
  if (process.env.SILICONFLOW_API_KEY) {
    return {
      apiKey: process.env.SILICONFLOW_API_KEY,
      baseURL: process.env.LLM_BASE_URL || SILICONFLOW_API_URL,
      model: process.env.LLM_MODEL || "deepseek-ai/DeepSeek-V3.2",
      isSiliconFlow: true,
    };
  }
  return null;
}

/**
 * 延迟函数
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * 调用 LLM API 生成摘要（单次尝试）
 */
async function callLLMAPI(client, llmConfig, prompt, attempt = 1) {
  try {
    const payload = {
      model: llmConfig.model,
      messages: [
        {
          role: "user",
          content: prompt
        }
      ],
      stream: false,
      max_tokens: llmConfig.isSiliconFlow ? 32767 : 8192,
      temperature: 0.5,
      top_p: 0.7,
      frequency_penalty: 0.5,
      n: 1,
    };

    if (llmConfig.isSiliconFlow) {
      payload.thinking_budget = 32767;
      payload.min_p = 0.05;
      payload.top_k = 50;
      payload.response_format = { type: "text" };
    }

    const response = await client.chat.completions.create(payload);

    const summary = response.choices[0]?.message?.content?.trim();
    
    if (summary) {
      return summary;
    } else {
      throw new Error("Empty response from LLM API");
    }
  } catch (error) {
    // 详细的错误信息
    let errorMsg = error.message || 'Unknown error';
    
    if (error.status) {
      errorMsg += ` (HTTP ${error.status})`;
    }
    
    if (error.response) {
      const responseData = error.response;
      if (responseData.status) {
        errorMsg += ` - Status: ${responseData.status}`;
      }
      if (responseData.data) {
        try {
          const errorData = typeof responseData.data === 'string' 
            ? JSON.parse(responseData.data) 
            : responseData.data;
          if (errorData.error) {
            errorMsg += ` - ${JSON.stringify(errorData.error)}`;
          }
        } catch (e) {
          errorMsg += ` - Response: ${JSON.stringify(responseData.data).substring(0, 200)}`;
        }
      }
    }
    
    // OpenAI SDK 错误处理
    if (error.statusCode) {
      errorMsg += ` (Status Code: ${error.statusCode})`;
    }
    
    throw new Error(errorMsg);
  }
}

/**
 * 带重试的 LLM 摘要生成
 */
export async function generateSummary(newsData, timestamp, maxRetries = 5) {
  const llmConfig = resolveLLMConfig();

  if (!llmConfig) {
    console.warn("⚠️  DEEPSEEK_API_KEY / SILICONFLOW_API_KEY not set, skipping summary generation");
    return null;
  }

  console.log(`   🤖 使用模型: ${llmConfig.model} (${llmConfig.baseURL})`);

  const client = new OpenAI({
    apiKey: llmConfig.apiKey,
    baseURL: llmConfig.baseURL,
    timeout: 600000,  // 10分钟超时（600秒），允许LLM有足够时间生成长内容
    maxRetries: 0,   // 禁用 OpenAI SDK 自己的重试，我们自己控制
  });

  // 构建基础提示词（不包含新闻内容部分）
  const basePromptPrefix = `当前时间戳：${timestamp}

以下是今日（${new Date(timestamp).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })})收集的科研与技术热点新闻：

`;

  const basePromptSuffix = `

请将以上新鲜抓取的科研与技术新闻，整理成一份**三段式超长深度中文精读日报**（4000~5500 字左右，充分展开，不要惜字如金、不要只挑三五条一笔带过）。

请严格按以下结构组织输出：
## ⚡ 今日核心速览
用 3~5 条精炼的一句话总结今天全网最重磅的技术信号与主线，方便读者 30 秒抓住全局。

## 🚀 Google & Antigravity 专属追踪
专门汇总今天「Google Antigravity 官方动态」（版本更新日志、博客）以及「Google AI & 开发者生态」（DeepMind、Google Research、Google AI Blog、Google Developers）的最新内容，详细拆解版本号、新特性、底层技术原理与开发者影响。如果今天这两类确实没有抓取到新条目，请明确写一句「今日暂无新动态（近 3 天已推送内容已自动去重）」，切勿编造。

## 🔬 各技术板块深度中文解读
根据今天实际抓取到的新闻密度**动态划分小节并分配篇幅**（例如：前沿模型与实验室动态 OpenAI / Anthropic / Hugging Face、GitHub 热门开源项目精选、Agent 与 RAG 工程实践、系统编程与 arXiv 硬核论文等）。每条重点新闻都要讲透：**具体项目/论文名称、解决了什么痛点、核心技术方案/亮点是什么、为什么值得关注**，尽量覆盖所有有价值的新条目，不要互相挤占。

## 🧭 趋势研判与分角色行动建议
先用 1~2 段提炼今天背后的行业共性趋势，再分别给**开发者 / 研究人员 / 学生**提供具体可落地的上手或研究建议。

要求：
1. 全程使用专业、清晰、信息密度高的中文撰写，可带一点工程师视角的犀利点评，但必须严格忠于给定素材，绝不虚构未出现的新闻或数据。
2. 总字数控制在 **4000~5500 字**左右（若当天新条目偏少则据实缩减，绝不注水）。
3. 不要使用 GitHub @username 格式（会触发通知）；需要点名时请写全名或不带 @ 的用户名。`;

  const basePromptLength = basePromptPrefix.length + basePromptSuffix.length;
  const MAX_TOTAL_LENGTH = 80000;
  const availableLength = MAX_TOTAL_LENGTH - basePromptLength;

  console.log(`   📏 基础提示词长度: ${basePromptLength} 字符`);
  console.log(`   📏 可用新闻内容长度: ${availableLength} 字符`);

  // 收集所有新闻项目和内容
  const newsItems = [];
  for (const block of newsData) {
    if (block.items.length === 0) continue;
    
    block.items.slice(0, 8).forEach((item, idx) => {
      const content = item.fullContent || item.snippet || "";
      let trimmedContent = "";
      let contentType = "";
      
      if (content && content.trim().length > 50) {
        // 放宽单条内容限制，减少信息截断
        trimmedContent = content.length > 1500 
          ? content.substring(0, 1500).trim() + '...'
          : content.trim();
        trimmedContent = trimmedContent.replace(/\n/g, ' ');
        contentType = item.contentType === 'fulltext' ? '全文' : 'RSS摘要';
      }
      
      newsItems.push({
        category: block.category,
        title: item.title || 'Untitled',
        source: item.source,
        link: item.link || '#',
        content: trimmedContent,
        contentType: contentType,
        hasContent: trimmedContent.length > 0
      });
    });
  }

  // 构建新闻内容的框架文本（不包括实际内容）
  let newsContentFramework = "今日科研与技术新闻内容：\n\n";
  let currentCategory = "";
  let itemIndex = 1;
  
  for (let idx = 0; idx < newsItems.length; idx++) {
    const item = newsItems[idx];
    
    if (item.category !== currentCategory) {
      newsContentFramework += `【${item.category}】\n`;
      currentCategory = item.category;
      itemIndex = 1;
    }
    
    newsContentFramework += `\n${itemIndex}. ${item.title} (来源: ${item.source})\n`;
    // 移除链接，因为链接对AI来说没有意义
    newsContentFramework += `   内容（${item.contentType || '无'}）: `;
    
    // 为内容预留位置，使用新闻项目在数组中的索引
    newsContentFramework += `{CONTENT_${idx}}\n`;
    itemIndex++;
  }

  // 计算框架文本长度
  const frameworkLength = newsContentFramework.length;
  const totalContentPlaceholderLength = newsItems.reduce((sum, item, idx) => {
    return sum + `{CONTENT_${idx}}`.length;
  }, 0);
  
  const actualAvailableLength = availableLength - frameworkLength + totalContentPlaceholderLength;
  console.log(`   📏 新闻框架长度: ${frameworkLength} 字符`);
  console.log(`   📏 实际可用于新闻内容的长度: ${actualAvailableLength} 字符`);

  // 计算所有新闻内容的总长度
  const totalContentLength = newsItems.reduce((sum, item) => sum + item.content.length, 0);
  console.log(`   📏 所有新闻内容总长度: ${totalContentLength} 字符`);

  // 如果超过限制，对每个新闻内容进行等比例缩减排减
  let newsContent = newsContentFramework;
  
  if (totalContentLength > actualAvailableLength) {
    const reductionRatio = actualAvailableLength / totalContentLength;
    console.log(`   ⚠️  内容超限，需要缩减至 ${actualAvailableLength.toFixed(0)} 字符（缩减比例: ${(reductionRatio * 100).toFixed(1)}%）`);
    
    // 对每个新闻内容进行缩减
    newsItems.forEach((item, idx) => {
      const originalLength = item.content.length;
      const targetLength = Math.floor(originalLength * reductionRatio);
      const truncatedContent = item.content.substring(0, Math.max(100, targetLength - 10)).trim() + '...';
      
      // 替换占位符
      const placeholder = `{CONTENT_${idx}}`;
      newsContent = newsContent.replace(placeholder, truncatedContent);
      
      console.log(`      - 新闻 ${idx + 1}: ${originalLength} → ${truncatedContent.length} 字符`);
    });
  } else {
    // 不需要缩减，直接填充内容
    newsItems.forEach((item, idx) => {
      const placeholder = `{CONTENT_${idx}}`;
      const contentToInsert = item.hasContent ? item.content : '(仅标题，无详细内容)';
      newsContent = newsContent.replace(placeholder, contentToInsert);
    });
  }

  // 组装完整 prompt
  const prompt = basePromptPrefix + newsContent + basePromptSuffix;
  
  console.log(`   📏 最终 Prompt 长度: ${prompt.length} 字符 (限制: ${MAX_TOTAL_LENGTH} 字符)`);
  
  if (prompt.length > MAX_TOTAL_LENGTH) {
    console.error(`   ❌ 警告: Prompt 仍然超过限制 (${prompt.length} > ${MAX_TOTAL_LENGTH})`);
    // 强制截断
    const truncatedPrompt = prompt.substring(0, MAX_TOTAL_LENGTH - 100) + '\n\n(内容已强制截断)';
    console.log(`   ⚠️  已强制截断至 ${truncatedPrompt.length} 字符`);
    
    // 使用截断后的 prompt 继续重试逻辑
    let lastError = null;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        if (attempt > 1) {
          const delayMs = Math.min(2000 * Math.pow(2, attempt - 2), 30000);
          console.log(`   ⏳ 等待 ${delayMs / 1000} 秒后重试 (第 ${attempt}/${maxRetries} 次尝试)...`);
          await sleep(delayMs);
        }
        
        console.log(`   🔄 尝试生成摘要 (第 ${attempt}/${maxRetries} 次，使用截断后的 prompt)...`);
        const summary = await callLLMAPI(client, llmConfig, truncatedPrompt, attempt);
        console.log(`   ✅ 摘要生成成功 (${summary.length} 字符)`);
        return summary;
      } catch (error) {
        lastError = error;
        console.error(`   ❌ 第 ${attempt}/${maxRetries} 次尝试失败:`, error.message);
        if (attempt === maxRetries) {
          console.error(`   ⚠️  所有尝试均失败`);
          return null;
        }
      }
    }
    return null;
  }

  // 重试逻辑
  let lastError = null;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      if (attempt > 1) {
        // 指数退避：2秒、4秒、8秒、16秒、32秒，最大30秒
        const delayMs = Math.min(2000 * Math.pow(2, attempt - 2), 30000);
        console.log(`   ⏳ 等待 ${delayMs / 1000} 秒后重试 (第 ${attempt}/${maxRetries} 次尝试)...`);
        await sleep(delayMs);
      }
      
      console.log(`   🔄 尝试生成摘要 (第 ${attempt}/${maxRetries} 次)...`);
      const summary = await callLLMAPI(client, llmConfig, prompt, attempt);
      
      console.log(`   ✅ 摘要生成成功 (${summary.length} 字符)`);
      return summary;
      
    } catch (error) {
      lastError = error;
      const isLastAttempt = attempt === maxRetries;
      
      console.error(`   ❌ 第 ${attempt}/${maxRetries} 次尝试失败:`, error.message);
      
      // 如果是最后一次尝试，不继续
      if (isLastAttempt) {
        console.error(`   ⚠️  所有 ${maxRetries} 次尝试均失败，放弃生成摘要`);
        console.error(`   📋 最后错误详情: ${error.message}`);
        
        // 如果是 400 错误，可能是请求参数问题，给出提示
        if (error.message.includes('400')) {
          console.error(`   💡 提示: 400 错误通常表示请求参数有问题，可能是:`);
          console.error(`      - prompt 过长（当前 ${prompt.length} 字符）`);
          console.error(`      - max_tokens 或 thinking_budget 设置过大`);
          console.error(`      - API 参数不合法`);
        } else if (error.message.includes('429')) {
          console.error(`   💡 提示: 429 错误表示请求频率过高，请稍后再试`);
        } else if (error.message.includes('500') || error.message.includes('502') || error.message.includes('503')) {
          console.error(`   💡 提示: 服务器错误，可能是 API 服务暂时不可用`);
        }
        
        return null;
      }
    }
  }
  
  return null;
}
