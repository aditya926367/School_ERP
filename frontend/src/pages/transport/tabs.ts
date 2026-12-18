// The Transport sections: used by TransportPage and by the sidebar (DashboardLayout)
import { BarChart3, Bus, Fuel, MapPinned, ReceiptIndianRupee, UserCog, Wrench } from "lucide-react";

export const TRANSPORT_TABS = [
  {
    id: "overview", label: "Overview", menuLabel: "Transport Overview", icon: BarChart3,
    hint: "Transport costs for a period, per bus and per type of expense.",
    adminHint: "School buses, their daily running, fuel and expenses, routes and which student travels on which bus.",
  },
  {
    id: "buses", label: "Buses", menuLabel: "Buses", icon: Bus,
    hint: "The school's buses, drivers and their latest odometer reading.",
    adminHint: "The school's buses, drivers and their latest odometer reading.",
  },
  {
    id: "assign", label: "Assign driver & route", menuLabel: "Assign Driver & Route", icon: UserCog,
    hint: "Which driver (from staff) drives each bus and which routes it runs (set by the admin).",
    adminHint: "Pick each bus's driver from the staff list (type or choose) and the routes it runs: from where to where, distance and time.",
  },
  {
    id: "daily", label: "Daily log & fuel", menuLabel: "Daily Log & Fuel", icon: Fuel,
    hint: "Record each bus's daily km and fuel with the fuel slip.",
    adminHint: "Each bus's daily km and fuel, with the fuel slip.",
  },
  {
    id: "expenses", label: "Bus expenses", menuLabel: "Bus Expenses", icon: Wrench,
    hint: "Record every bus expense (tyre, service, repair ...) with its bill.",
    adminHint: "Every bus expense (tyre, service, repair ...) with its bill.",
  },
  {
    id: "bus-report", label: "Bus-wise expenses", menuLabel: "Bus-wise Expenses", icon: ReceiptIndianRupee,
    hint: "Enter a bus number to see all its expenses day by day and month by month.",
    adminHint: "Enter a bus number to see all its expenses day by day and month by month.",
  },
  {
    id: "routes", label: "Bus routes & students", menuLabel: "Bus Routes & Students", icon: MapPinned,
    hint: "Bus routes and which student travels on which bus (set by the admin).",
    adminHint: "Create bus routes (from, to, distance, travel time, stops and timings) and assign each student to a route and stop.",
  },
] as const;

export type TransportTabId = (typeof TRANSPORT_TABS)[number]["id"];

// Sidebar items for the Transport group
export const transportMenu = TRANSPORT_TABS.map(({ id, menuLabel, icon }) => ({
  label: menuLabel, path: `/transport/${id}`, icon,
}));
