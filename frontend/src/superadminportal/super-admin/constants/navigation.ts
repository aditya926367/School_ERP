import { Palette } from "lucide-react";
import { SlidersHorizontal } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  School,
  Users,
  ShieldCheck,
  ClipboardList,
  ClipboardCheck,
  WalletCards,
  RefreshCw,
  BarChart3,
  MessageSquare,
  FileText,
  Settings,
} from "lucide-react";
export const SUPER_ADMIN_BASE = "/super-admin";
export interface NavigationItem {
  label: string;
  path: string;
  icon: LucideIcon;
  end?: boolean;
}
export interface NavigationGroup {
  label: string;
  items: NavigationItem[];
}
export const navigationGroups: NavigationGroup[] = [
  {
    label: "Workspace",
    items: [
      {
        label: "Dashboard",
        path: `${SUPER_ADMIN_BASE}/dashboard`,
        icon: LayoutDashboard,
        end: true,
      },
    ],
  },
  {
    label: "Client Management",
    items: [
      {
        label: "Organizations",
        path: `${SUPER_ADMIN_BASE}/organizations`,
        icon: Users,
      },
      {
        label: "Schools",
        path: `${SUPER_ADMIN_BASE}/schools`,
        icon: School,
        end: true,
      },
      {
        label: "Create School",
        path: `${SUPER_ADMIN_BASE}/schools/create`,
        icon: School,
        end: true,
      },
      {
        label: "School Admins",
        path: `${SUPER_ADMIN_BASE}/school-admins`,
        icon: ShieldCheck,
      },
    ],
  },
  {
    label: "Subscription Management",
    items: [
      {
        label: "Subscription Plans",
        path: `${SUPER_ADMIN_BASE}/subscription-plans`,
        icon: ClipboardList,
      },
      {
        label: "Subscriptions",
        path: `${SUPER_ADMIN_BASE}/subscriptions`,
        icon: ClipboardCheck,
      },
      {
        label: "Payments",
        path: `${SUPER_ADMIN_BASE}/payments`,
        icon: WalletCards,
      },
      {
        label: "Renewals",
        path: `${SUPER_ADMIN_BASE}/renewals`,
        icon: RefreshCw,
      },
    ],
  },
  {
    label: "Reports & Support",
    items: [
      {
        label: "Reports",
        path: `${SUPER_ADMIN_BASE}/reports`,
        icon: BarChart3,
      },
      {
        label: "Support",
        path: `${SUPER_ADMIN_BASE}/support`,
        icon: MessageSquare,
      },
    ],
  },
  {
    label: "Administration",
    items: [
      {
        label: "Feature Management",
        path: `${SUPER_ADMIN_BASE}/features`,
        icon: SlidersHorizontal,
      },
      {
        label: "School Customization",
        path: `${SUPER_ADMIN_BASE}/customization`,
        icon: Palette,
      },
      {
        label: "Audit Logs",
        path: `${SUPER_ADMIN_BASE}/audit-logs`,
        icon: FileText,
      },
      {
        label: "Settings",
        path: `${SUPER_ADMIN_BASE}/settings`,
        icon: Settings,
      },
    ],
  },
];
export const PAGE_LABELS: Record<string, string> = {
  ...Object.fromEntries(
    navigationGroups.flatMap(group =>
      group.items.map(item => [
        item.path.split("/").pop()!,
        item.label,
      ])
    )
  ),
  features: "Feature Management",
  customization: "School Customization",
};