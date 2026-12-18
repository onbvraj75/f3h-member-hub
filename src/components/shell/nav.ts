import { CalendarCheck, LayoutDashboard, LayoutGrid, Trophy, UserRound, CalendarClock, Users, Boxes, TrendingUp, ListPlus, NotebookPen, PieChart, ListChecks } from "lucide-react";

export const MEMBER_NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/attendance", label: "Attendance", icon: CalendarCheck },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/sectors", label: "Sectors", icon: TrendingUp },
  { href: "/journal", label: "Journal", icon: NotebookPen },
  { href: "/habits", label: "Habits", icon: ListChecks },
  { href: "/apps", label: "Apps", icon: LayoutGrid },
  { href: "/profile", label: "Profile", icon: UserRound },
];

export const ADMIN_NAV = [
  { href: "/admin/sessions", label: "Meetings", icon: CalendarClock },
  { href: "/admin/members", label: "Members", icon: Users },
  { href: "/admin/apps", label: "App registry", icon: Boxes },
  { href: "/admin/others-sector", label: "Others sector", icon: ListPlus },
  { href: "/admin/journal", label: "Journal totals", icon: PieChart },
];
