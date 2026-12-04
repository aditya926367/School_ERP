import { getPreviewOrganizations } from "./organizationPreviewStore";

import { getPreviewSchools } from "./schoolPreviewStore";
import {
  getPreviewSubscriptions,
  getSubscriptionStatus,
} from "./subscriptionPreviewStore";
import {
  getPreviewPayments,
  getSubscriptionPaymentSummary,
} from "./paymentPreviewStore";
import { isRenewalEligible } from "./renewalPreviewStore";
import { getPreviewTickets } from "./supportPreviewStore";
import { getPreviewAuditLogs } from "./auditLogPreviewStore";
import type {
  DashboardSnapshot,
} from "../types/dashboard.types";
function sumMoney(values: number[]) {
  return values.reduce(
    (sum, value) => sum + Math.round(value * 100),
    0
  ) / 100;
}
export function getDashboardSnapshot(): DashboardSnapshot {
  const schools = getPreviewSchools();
  const subscriptions = getPreviewSubscriptions();
  const payments = getPreviewPayments();
  const tickets = getPreviewTickets();
  const activities = getPreviewAuditLogs();
  const activeSchools = schools.filter(
    school => school.status === "Active"
  );
  const activeSchoolIds = new Set(
    activeSchools.map(school => school.id)
  );
  const billableSubscriptions = subscriptions.filter(
    item => !item.cancelledAt
  );
  const activeSubscriptions = subscriptions.filter(
    item => ["Active", "Expiring Soon"].includes(
      getSubscriptionStatus(item)
    )
  );
  const renewals = subscriptions.filter(
    item =>
      activeSchoolIds.has(item.schoolId) &&
      getSubscriptionStatus(item) === "Expiring Soon" &&
      isRenewalEligible(item, subscriptions)
  ).sort(
    (a, b) => a.endDate.localeCompare(b.endDate)
  );
  return {
    stats: {
      totalSchools: schools.length,
      activeSchools: activeSchools.length,
      inactiveSchools:
        schools.length - activeSchools.length,
      totalOrganizations: getPreviewOrganizations().length,
      totalStudents: schools.reduce(
        (sum, school) => sum + school.studentCount,
        0
      ),
      totalSubscriptions: subscriptions.length,
      activeSubscriptions: activeSubscriptions.length,
      expiredSubscriptions: subscriptions.filter(
        item => getSubscriptionStatus(item) === "Expired"
      ).length,
      upcomingSubscriptions: subscriptions.filter(
        item => getSubscriptionStatus(item) === "Upcoming"
      ).length,
      totalCollected: sumMoney(
        payments.map(item => item.amount)
      ),
      outstandingAmount: sumMoney(
        billableSubscriptions.map(
          item => getSubscriptionPaymentSummary(
            item,
            payments
          ).outstanding
        )
      ),
      upcomingRenewals: renewals.length,
      openTickets: tickets.filter(
        item => ["Open", "In Progress"].includes(item.status)
      ).length,
    },
    renewals: renewals.slice(0, 5),
    activities: activities.slice(0, 5),
    schoolNames: Object.fromEntries(
      schools.map(school => [school.id, school.name])
    ),
  };
}