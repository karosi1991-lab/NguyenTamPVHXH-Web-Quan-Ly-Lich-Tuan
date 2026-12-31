import type { StaffScheduleRow } from '../types/schedule';
import { normalizeVietnameseSearch } from './sheetParser';

export interface AvatarTone {
  bg: string;
  text: string;
  ring: string;
}

const PASTEL_AVATAR_TONES: AvatarTone[] = [
  { bg: 'bg-sky-50', text: 'text-[#0F3D5E]', ring: 'ring-sky-200/80' },
  { bg: 'bg-teal-50', text: 'text-[#134E4A]', ring: 'ring-teal-200/80' },
  { bg: 'bg-slate-100', text: 'text-slate-700', ring: 'ring-slate-200' },
  { bg: 'bg-cyan-50', text: 'text-cyan-900', ring: 'ring-cyan-200/80' },
  { bg: 'bg-emerald-50', text: 'text-emerald-800', ring: 'ring-emerald-200/80' },
  { bg: 'bg-amber-50', text: 'text-amber-900', ring: 'ring-amber-200/80' },
];

export function getVietnameseInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  const secondLast = parts[parts.length - 2];
  const last = parts[parts.length - 1];
  return `${secondLast.charAt(0)}${last.charAt(0)}`.toUpperCase();
}

export function getAvatarTone(name: string): AvatarTone {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return PASTEL_AVATAR_TONES[hash % PASTEL_AVATAR_TONES.length];
}

export function getLeadershipLabel(staff: StaffScheduleRow): string | null {
  const roleLower = staff.role.toLowerCase();
  if (roleLower.includes('phó trưởng phòng')) return 'Phó Trưởng phòng';
  if (roleLower.includes('trưởng phòng')) return 'Trưởng phòng';
  if (roleLower.includes('lãnh đạo')) return 'Lãnh đạo phòng';

  const normName = normalizeVietnameseSearch(staff.name);
  if (
    normName.includes('nguyen tan em') ||
    normName.includes('nguyen thi thai hoa')
  ) {
    return 'Lãnh đạo phòng';
  }

  return null;
}

export function getStaffDisplayRole(staff: StaffScheduleRow): string {
  return staff.role || 'Chuyên viên';
}

export interface TaskClassification {
  categoryLabel: string | null;
  cardClass: string;
  sessionTextClass: string;
  dotClass: string | null;
}

export function classifyTask(content: string): TaskClassification {
  const lower = content.toLowerCase();

  if (/(họp|hội nghị|hội đồng|giao ban|tập huấn|dự họp|tham dự)/.test(lower)) {
    return {
      categoryLabel: 'Họp / Hội nghị',
      cardClass: 'bg-[#F8FAFC] border-l-[3px] border-l-[#0284C7]',
      sessionTextClass: 'text-[#0369A1]',
      dotClass: 'bg-[#0284C7]',
    };
  }

  if (/(tiếp nhận|hồ sơ|hành chính công|một cửa|trực cơ quan|chứng thực)/.test(lower)) {
    return {
      categoryLabel: 'Tiếp nhận hồ sơ',
      cardClass: 'bg-[#F8FAFC] border-l-[3px] border-l-[#0D9488]',
      sessionTextClass: 'text-[#0F766E]',
      dotClass: 'bg-[#0D9488]',
    };
  }

  if (/(kiểm tra|thẩm định|giám sát|đoàn|đánh giá|khảo sát|hội thi)/.test(lower)) {
    return {
      categoryLabel: 'Kiểm tra / Thẩm định',
      cardClass: 'bg-[#F8FAFC] border-l-[3px] border-l-[#B45309]/75',
      sessionTextClass: 'text-[#B45309]',
      dotClass: 'bg-[#B45309]',
    };
  }

  if (/(cơ sở|ấp|ban nhân dân|địa bàn|trường|tuyên truyền|nông thôn mới)/.test(lower)) {
    return {
      categoryLabel: 'Cơ sở / Địa bàn',
      cardClass: 'bg-[#F8FAFC] border-l-[3px] border-l-emerald-600/80',
      sessionTextClass: 'text-emerald-700',
      dotClass: 'bg-emerald-600',
    };
  }

  // Neutral editorial style without adding a generic "CHUYÊN MÔN" tag
  return {
    categoryLabel: null,
    cardClass: 'bg-white border-l-[3px] border-l-slate-300',
    sessionTextClass: 'text-slate-700',
    dotClass: null,
  };
}
