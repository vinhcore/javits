import { db } from '../db';
import { decryptSecret, encryptSecret } from '../auth/crypto';
import { refreshAccessToken } from '../auth/google';
import { getLLMForUser } from '../llm';

export interface EmailItem {
  id: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
}

export async function getValidAccessToken(userId: string): Promise<string> {
  const conn = await db.googleConnection.findUnique({
    where: { userId },
  });
  if (!conn) {
    throw new Error('Google connection not found');
  }

  const now = new Date();
  // Refresh if within 5 minutes of expiration
  const bufferTime = 5 * 60 * 1000;
  if (conn.expiresAt.getTime() - now.getTime() > bufferTime) {
    return decryptSecret(conn.accessTokenEnc);
  }

  if (!conn.refreshTokenEnc) {
    throw new Error('Google refresh token not available. Please reconnect.');
  }

  const refreshToken = decryptSecret(conn.refreshTokenEnc);
  const refreshed = await refreshAccessToken(refreshToken);

  const accessTokenEnc = encryptSecret(refreshed.access_token);
  const expiresAt = new Date(Date.now() + refreshed.expires_in * 1000);

  await db.googleConnection.update({
    where: { userId },
    data: {
      accessTokenEnc,
      expiresAt,
    },
  });

  return refreshed.access_token;
}

export async function fetchRecentEmails(accessToken: string, limit = 10): Promise<EmailItem[]> {
  // Query unread emails
  const listUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${limit}&q=is:unread`;
  const listRes = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!listRes.ok) {
    const errText = await listRes.text();
    throw new Error(`Failed to list Gmail messages: ${errText}`);
  }

  const listData = (await listRes.json()) as { messages?: Array<{ id: string }> };
  const messages = listData.messages || [];
  if (messages.length === 0) return [];

  const items: EmailItem[] = [];
  for (const msg of messages) {
    try {
      const detailUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}`;
      const detailRes = await fetch(detailUrl, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!detailRes.ok) continue;

      const detailData = (await detailRes.json()) as {
        id: string;
        snippet: string;
        payload?: {
          headers?: Array<{ name: string; value: string }>;
        };
      };

      const headers = detailData.payload?.headers || [];
      const from = headers.find((h) => h.name.toLowerCase() === 'from')?.value || 'Unknown';
      const subject = headers.find((h) => h.name.toLowerCase() === 'subject')?.value || '(No Subject)';
      const date = headers.find((h) => h.name.toLowerCase() === 'date')?.value || 'Unknown Date';

      items.push({
        id: detailData.id,
        from,
        subject,
        date,
        snippet: detailData.snippet || '',
      });
    } catch (e) {
      console.error(`Failed to fetch detail for message ${msg.id}:`, e);
    }
  }

  return items;
}

export async function getGmailSummary(userId: string, limit = 10): Promise<string> {
  let accessToken: string;
  try {
    accessToken = await getValidAccessToken(userId);
  } catch (e: any) {
    return `⚠️ Không thể kết nối với Gmail: ${e.message}. Vui lòng kết nối tài khoản Google trong phần Cài đặt.`;
  }

  let emails: EmailItem[];
  try {
    emails = await fetchRecentEmails(accessToken, limit);
  } catch (e: any) {
    return `⚠️ Lỗi khi tải email từ Gmail: ${e.message}`;
  }

  if (emails.length === 0) {
    return '📧 Bạn không có email mới chưa đọc nào trong hộp thư!';
  }

  // Format email details for the LLM prompt
  const emailListStr = emails
    .map(
      (email, index) =>
        `[Email #${index + 1}]\n- Từ: ${email.from}\n- Tiêu đề: ${email.subject}\n- Ngày: ${email.date}\n- Tóm tắt nội dung: ${email.snippet}\n`,
    )
    .join('\n');

  try {
    const llm = await getLLMForUser(userId);
    const systemPrompt = [
      'Bạn là trợ lý AI chuyên nghiệp tổng hợp Gmail và thông báo thông tin quan trọng.',
      'Đầu vào: Danh sách các email chưa đọc gần đây của user.',
      'Nhiệm vụ của bạn:',
      '1. Phân loại và lọc các email QUAN TRỌNG (ví dụ: công việc, hóa đơn cần thanh toán, yêu cầu hành động trực tiếp, liên lạc cá nhân khẩn cấp).',
      '2. Bỏ qua các email spam, quảng cáo, bản tin định kỳ (newsletter), thông báo tự động không quan trọng.',
      '3. Cung cấp bản tóm tắt ngắn gọn và rõ ràng bằng TIẾNG VIỆT cho từng email quan trọng.',
      '4. Nếu không có email nào thực sự quan trọng, hãy báo rõ cho user biết (ví dụ: "Không có email quan trọng nào cần xử lý ngay").',
      '5. Định dạng đầu ra thân thiện, gọn gàng, sử dụng emoji phù hợp (ví dụ: 🔴 cho khẩn cấp/hành động cần làm, 💼 cho công việc, 💸 cho hóa đơn).',
    ].join('\n');

    const response = await llm.generate({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `Hãy tổng hợp danh sách email sau:\n\n${emailListStr}` },
      ],
      temperature: 0.3,
    });

    return response.text.trim();
  } catch (err: any) {
    console.error('[LLM Error] Failed to generate Gmail summary:', err);
    // Return a basic manual summary if LLM fails
    const list = emails.map((e) => `- **${e.from}**: ${e.subject}`).join('\n');
    return `⚠️ Gặp lỗi khi dùng AI để tóm tắt. Dưới đây là danh sách các email chưa đọc mới nhất của bạn:\n\n${list}`;
  }
}
