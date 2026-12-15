import {
  Home, CalendarDays, Banknote, Bell, User, Users, ShieldCheck, Layers, Lock, Clock,
  Settings, Calculator, FileText, Archive, Eye, type LucideIcon,
} from 'lucide-react';
import type { IconName } from '@/lib/roles';

const MAP: Record<IconName, LucideIcon> = {
  home: Home, calendar: CalendarDays, cash: Banknote, bell: Bell, user: User, users: Users,
  shield: ShieldCheck, layers: Layers, lock: Lock, clock: Clock, settings: Settings,
  calculator: Calculator, file: FileText, archive: Archive, eye: Eye,
};

export function Icon({ name, className = 'h-[18px] w-[18px]' }: { name: IconName; className?: string }) {
  const C = MAP[name];
  return <C className={className} aria-hidden />;
}
