import fetch from "node-fetch";

/**
 * 按最大长度切分长文本，优先在换行处断开
 */
function splitMessage(text, maxLength = 3800) {
  if (text.length <= maxLength) return [text];

  const chunks = [];
  let remaining = text;
  while (remaining.length > maxLength) {
    let splitIdx = remaining.lastIndexOf("\n", maxLength);
    if (splitIdx <= 0) splitIdx = maxLength;
    chunks.push(remaining.slice(0, splitIdx).trim());
    remaining = remaining.slice(splitIdx).trim();
  }
  if (remaining.length > 0) chunks.push(remaining);
  return chunks;
}

/**
 * 推送到飞书自定义群机器人
 */
async function sendFeishu(webhookUrl, title, content) {
  const payload = {
    msg_type: "text",
    content: {
      text: `${title}\n\n${content}`
    }
  };

  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  if (!res.ok || (data.code !== undefined && data.code !== 0)) {
    throw new Error(`Feishu HTTP ${res.status}: ${JSON.stringify(data)}`);
  }
}

/**
 * 推送到 Telegram Bot
 */
async function sendTelegram(botToken, chatId, title, content) {
  const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
  const chunks = splitMessage(`${title}\n\n${content}`, 3800);

  for (const chunk of chunks) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: chunk,
        disable_web_page_preview: true
      })
    });

    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(`Telegram HTTP ${res.status}: ${JSON.stringify(data)}`);
    }
  }
}

/**
 * 发送可选的多渠道通知（零额外 Token 消耗）
 */
export async function sendNotifications({ today, timeSlotLabel, summary, filename }) {
  const feishuWebhook = process.env.FEISHU_WEBHOOK;
  const tgBotToken = process.env.TG_BOT_TOKEN;
  const tgChatId = process.env.TG_CHAT_ID;

  if (!feishuWebhook && !(tgBotToken && tgChatId)) {
    console.log("ℹ️  未配置 FEISHU_WEBHOOK 或 TG_BOT_TOKEN/TG_CHAT_ID，跳过消息推送");
    return;
  }

  const title = `📰 AI & 科研技术日报 (${today} ${timeSlotLabel})`;
  const body = summary
    ? `${summary}\n\n📄 完整归档：daily/${filename}`
    : `今日日报已生成（未启用或未成功生成 LLM 摘要），完整归档：daily/${filename}`;

  if (feishuWebhook) {
    try {
      await sendFeishu(feishuWebhook, title, body);
      console.log("✅ 飞书推送成功");
    } catch (err) {
      console.error("⚠️  飞书推送失败（不影响日报归档）:", err.message);
    }
  }

  if (tgBotToken && tgChatId) {
    try {
      await sendTelegram(tgBotToken, tgChatId, title, body);
      console.log("✅ Telegram 推送成功");
    } catch (err) {
      console.error("⚠️  Telegram 推送失败（不影响日报归档）:", err.message);
    }
  }
}
