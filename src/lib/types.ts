export type SessionType = "saturday" | "monday" | "special";
export type AppCategory = "AI Tool" | "Calculator" | "Course" | "Download" | "Community";

export interface Member {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  is_active: boolean;
  on_leaderboard: boolean;
  joined_at: string;
  user_id: string | null;
}

export interface Session {
  id: string;
  title: string;
  session_type: SessionType;
  starts_at: string;
  ends_at: string;
  points: number;
  checkin_opens_at: string;
  checkin_closes_at: string;
}

export interface AttendanceRow {
  id: string;
  session_id: string;
  checked_in_at: string;
  method: "code" | "admin";
  points_awarded: number;
  sessions?: Pick<Session, "title" | "session_type" | "starts_at"> | null;
}

export interface LeaderRow {
  member_id: string;
  full_name: string;
  sessions_attended: number;
  points: number;
  first_checkin: string | null;
  rank: number;
}

export interface MemberStats {
  member_id: string;
  total_sessions: number;
  attended: number;
  current_streak: number;
  best_streak: number;
  perfect_weeks: number;
  early_bird: boolean;
  total_points: number;
}

export interface HubApp {
  id: string;
  name: string;
  description: string;
  category: AppCategory;
  icon: string;
  url: string;
  open_mode: "embed" | "new_tab";
  is_active: boolean;
  sort_order: number;
  status: "live" | "coming_soon";
}

export const SESSION_SELECT = "id,title,session_type,starts_at,ends_at,points,checkin_opens_at,checkin_closes_at";
