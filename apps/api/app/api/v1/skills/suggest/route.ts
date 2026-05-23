import type { NextRequest } from 'next/server';
import { authenticateUser } from '@/lib/auth/context';
import { ok, fail } from '@/lib/http/response';
import { getLLMForUser } from '@/lib/llm';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const { userId } = await authenticateUser(req);
    const { title, description, level } = await req.json();

    if (!title) {
      throw new Error('Tên kỹ năng (title) là bắt buộc');
    }

    const llm = await getLLMForUser(userId);

    const titleLower = title.toLowerCase();
    const lvl = String(level || '').toLowerCase();
    const isLanguage =
      titleLower.includes('english') || titleLower.includes('tiếng anh') ||
      titleLower.includes('japanese') || titleLower.includes('tiếng nhật') ||
      titleLower.includes('chinese') || titleLower.includes('tiếng trung') ||
      titleLower.includes('korean') || titleLower.includes('tiếng hàn') ||
      lvl.startsWith('english_') || lvl.startsWith('japanese_') || lvl.startsWith('chinese_') || lvl.startsWith('korean_');

    let languageSpecificPrompt = '';
    if (isLanguage) {
      let langName = 'ngôn ngữ này';
      let curriculum = 'giáo trình chuẩn';
      let alphabetHint = '';

      if (titleLower.includes('english') || titleLower.includes('tiếng anh') || lvl.startsWith('english_')) {
        langName = 'tiếng Anh (English)';
        curriculum = 'Khung CEFR (A1-C2) và tài liệu chuẩn Cambridge';
        if (lvl.includes('a1') || titleLower.includes('0') || titleLower.includes('scratch')) {
          alphabetHint = '- BẮT BUỘC bắt đầu từ con số 0: bảng chữ cái, phát âm Phonics cơ bản.';
        }
      } else if (titleLower.includes('japanese') || titleLower.includes('tiếng nhật') || lvl.startsWith('japanese_')) {
        langName = 'tiếng Nhật (Japanese)';
        curriculum = 'Giáo trình Minna no Nihongo, Soumatoume, Shinkanzen Master';
        if (lvl.includes('n5') || titleLower.includes('0') || titleLower.includes('scratch')) {
          alphabetHint = '- BẮT BUỘC bắt đầu từ con số 0: bảng chữ cái Hiragana, Katakana, quy tắc viết nét vẽ sơ cấp.';
        }
      } else if (titleLower.includes('chinese') || titleLower.includes('tiếng trung') || lvl.startsWith('chinese_')) {
        langName = 'tiếng Trung (Chinese)';
        curriculum = 'Giáo trình HSK Standard Course và Boya Chinese';
        if (lvl.includes('hsk1') || titleLower.includes('0') || titleLower.includes('scratch')) {
          alphabetHint = '- BẮT BUỘC bắt đầu từ con số 0: hệ phiên âm Hán ngữ Pinyin, quy tắc 4 thanh điệu và các nét bút thuận cơ bản.';
        }
      } else if (titleLower.includes('korean') || titleLower.includes('tiếng hàn') || lvl.startsWith('korean_')) {
        langName = 'tiếng Hàn (Korean)';
        curriculum = 'Giáo trình Sogang, Đại học Quốc gia Seoul (SNU) hoặc Kyung Hee';
        if (lvl.includes('topik1') || titleLower.includes('0') || titleLower.includes('scratch')) {
          alphabetHint = '- BẮT BUỘC bắt đầu từ con số 0: bảng chữ cái Hangul, cách ghép nguyên âm & phụ âm và các phụ âm cuối (patchim).';
        }
      }

      languageSpecificPrompt = `
=== VAI TRÒ CHUYÊN GIA NGOẠI NGỮ BẢN XỨ ===
Bạn đóng vai trò là một người bản xứ (${langName}) có trình độ cao nhất, có chuyên môn sư phạm xuất sắc.
Hãy thiết kế lộ trình bám sát giáo trình chuẩn: ${curriculum}.
Trình độ hiện tại: "${level}".
${alphabetHint}

=== NHIỆM VỤ THỬ THÁCH ===
Trong số các task thực hành được sinh ra, phải có ít nhất 1 task mang tính chất thử thách để người học tổng hợp kiến thức, tiêu đề của task này bắt buộc bắt đầu bằng: "⚡ [Thử Thách]: ".
`;
    }

    const prompt = `Bạn là một chuyên gia hàng đầu và là mentor về kỹ năng "${title}".
Trình độ hiện tại của học viên: "${level}".
${description ? `Mô tả định hướng của học viên: "${description}"` : ''}
${languageSpecificPrompt}

Nhiệm vụ của bạn là phân tích và gợi ý một lộ trình gồm các KỸ NĂNG NHỎ (sub-skills) quan trọng và thực tế nhất để học viên luyện tập.
Mỗi kỹ năng nhỏ phải chia thành các task siêu nhỏ (bắt đầu bằng dấu gạch ngang -) mang tính thực hành cao.

Trả về kết quả ĐÚNG VỚI ĐỊNH DẠNG MARKDOWN SAU (KHÔNG DÙNG DẤU NHÁY CODE BLOCK, KHÔNG GIẢI THÍCH THÊM):

Tên Nhóm Kỹ Năng 1
- Task thực hành cụ thể 1
- Task thực hành cụ thể 2

Tên Nhóm Kỹ Năng 2
- Task thực hành cụ thể 3
- Task thực hành cụ thể 4

(Chỉ trả về Markdown thuần, không giải thích, không in đậm tên nhóm kỹ năng, không cần chào hỏi).`;

    const output = await llm.generate({
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7,
    });

    // Clean output just in case it wraps in markdown blocks
    let markdown = output.text.trim();
    if (markdown.startsWith('```markdown')) markdown = markdown.replace(/^```markdown\n*/i, '');
    else if (markdown.startsWith('```')) markdown = markdown.replace(/^```\n*/i, '');
    markdown = markdown.replace(/\n*```$/i, '').trim();

    return ok({ markdown });
  } catch (error) {
    console.error('[SKILLS_SUGGEST]', error);
    return fail(error);
  }
}
