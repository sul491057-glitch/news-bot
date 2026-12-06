import fetch from "node-fetch";
import nodemailer from "nodemailer";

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
 * 将纯文本/简单 Markdown 转为适合邮件阅读的 HTML
 */
function formatEmailHtml(title, content) {
  const escaped = content
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/^### (.+)$/gm, "<h3 style='margin:16px 0 6px;color:#1f2937;font-size:16px;'>$1</h3>")
    .replace(/^## (.+)$/gm, "<h2 style='margin:22px 0 10px;padding:8px 12px;background:#f3f4f6;border-left:4px solid #2563eb;border-radius:4px;color:#111827;font-size:17px;'>$1</h2>")
    .replace(/^# (.+)$/gm, "<h1 style='margin:16px 0 10px;color:#111827;font-size:20px;'>$1</h1>")
    .replace(/链接：(https?:\/\/[^\s<]+)/g, "<a href='$1' style='display:inline-block;margin-top:2px;color:#2563eb;font-weight:500;text-decoration:none;'>🔗 阅读原文</a>")
    .replace(/(^|[\s(>])(https?:\/\/[^\s<]+)/g, "$1<a href='$2' style='color:#2563eb;text-decoration:none;'>🔗 查看链接</a>")
    .replace(/\n/g, "<br>");

  return `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:760px;margin:0 auto;padding:20px;color:#374151;line-height:1.75;font-size:15px;">
      <h2 style="color:#111827;margin-top:0;border-bottom:2px solid #e5e7eb;padding-bottom:8px;">${title}</h2>
      <div>${escaped}</div>
    </div>
  `;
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
 * 通过 SMTP 推送到邮箱（默认适配 QQ 邮箱 smtp.qq.com:465）
 */
async function sendEmail({ user, pass, to, host, port }, title, content) {
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass }
  });

  await transporter.sendMail({
    from: `"AI 日报机器人" <${user}>`,
    to: to || user,
    subject: title,
    text: `${title}\n\n${content}`,
    html: formatEmailHtml(title, content)
  });
}

/**
 * 发送可选的多渠道通知（零额外 Token 消耗）
 */
export async function sendNotifications({ today, timeSlotLabel, summary, filename, md }) {
  const feishuWebhook = process.env.FEISHU_WEBHOOK;
  const tgBotToken = process.env.TG_BOT_TOKEN;
  const tgChatId = process.env.TG_CHAT_ID;
  const emailUser = process.env.EMAIL_USER;
  const emailPass = process.env.EMAIL_PASS;
  const emailTo = process.env.EMAIL_TO || emailUser;
  const emailHost = process.env.EMAIL_HOST || "smtp.qq.com";
  const emailPort = Number(process.env.EMAIL_PORT || 465);

  const hasEmail = Boolean(emailUser && emailPass);
  const hasTelegram = Boolean(tgBotToken && tgChatId);

  if (!feishuWebhook && !hasTelegram && !hasEmail) {
    console.log("ℹ️  未配置任何推送渠道，跳过消息推送");
    return;
  }

  const title = `📰 AI & 科研技术日报 (${today} ${timeSlotLabel})`;
  const shortBody = summary
    ? `${summary}\n\n📄 完整归档：daily/${filename}`
    : `今日日报已生成（未启用或未成功生成 LLM 摘要），完整归档：daily/${filename}`;
  const fullEmailBody = md || shortBody;

  if (feishuWebhook) {
    try {
      await sendFeishu(feishuWebhook, title, shortBody);
      console.log("✅ 飞书推送成功");
    } catch (err) {
      console.error("⚠️  飞书推送失败（不影响日报归档）:", err.message);
    }
  }

  if (hasTelegram) {
    try {
      await sendTelegram(tgBotToken, tgChatId, title, shortBody);
      console.log("✅ Telegram 推送成功");
    } catch (err) {
      console.error("⚠️  Telegram 推送失败（不影响日报归档）:", err.message);
    }
  }

  if (hasEmail) {
    try {
      await sendEmail(
        { user: emailUser, pass: emailPass, to: emailTo, host: emailHost, port: emailPort },
        title,
        fullEmailBody
      );
      console.log(`✅ 邮件推送成功 -> ${emailTo}`);
    } catch (err) {
      console.error("⚠️  邮件推送失败（不影响日报归档）:", err.message);
    }
  }
}
