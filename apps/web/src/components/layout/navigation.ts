import {
  FileText,
  History,
  House,
  Inbox,
  Plug,
  Settings,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export const navigation: NavItem[] = [
  { href: "/overview", label: "Overview", icon: House },
  { href: "/applications", label: "Applications", icon: FileText },
  { href: "/review", label: "Review", icon: Inbox },
  { href: "/activity", label: "Activity", icon: History },
  { href: "/integrations", label: "Integrations", icon: Plug },
];

/** Reached from the account menu and search rather than the main navigation. */
export const settingsPage: NavItem = {
  href: "/settings",
  label: "Settings",
  icon: Settings,
};

export function isNavItemActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
