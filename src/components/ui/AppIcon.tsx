import {
  AppWindow, BarChart3, BookOpen, Bot, Brain, Calculator, Cpu, Download, FileText, GraduationCap, Landmark,
  LineChart, MessageSquareHeart, PiggyBank, PieChart, Shield, Sparkles, Target, TrendingUp, Trophy, Users,
  Wallet, Video, Calendar, ClipboardList, Lightbulb, Rocket, type LucideIcon,
} from "lucide-react";

export const APP_ICONS: Record<string, LucideIcon> = {
  AppWindow, BarChart3, BookOpen, Bot, Brain, Calculator, Cpu, Download, FileText, GraduationCap, Landmark,
  LineChart, MessageSquareHeart, PiggyBank, PieChart, Shield, Sparkles, Target, TrendingUp, Trophy, Users,
  Wallet, Video, Calendar, ClipboardList, Lightbulb, Rocket,
};

export function AppIcon({ name, size = 22, className }: { name: string; size?: number; className?: string }) {
  const Icon = APP_ICONS[name] ?? AppWindow;
  return <Icon size={size} className={className} />;
}
