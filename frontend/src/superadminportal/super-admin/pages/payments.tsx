import { useState } from "react";
import type { FormEvent } from "react";
import {
  Wallet,
  IndianRupee,
  CheckCircle,
  Clock,
  Plus,
  RotateCcw,
  X,
} from "lucide-react";
import PageHeader from "../../../components/common/PageHeader";
import SummaryCard from "../../../components/common/SummaryCard";
import SearchBar from "../../../components/common/SearchBar";
import FilterSelect from "../../../components/common/FilterSelect";
import DataTable from "../../../components/common/DataTable";
import type { DataTableColumn } from "../../../components/common/DataTable";
import Pagination from "../../../components/common/Pagination";
import StatusBadge from "../../../components/common/StatusBadge";
import ActionButtons from "../../../components/common/ActionButtons";
import { getPreviewSchools } from "../utils/schoolPreviewStore";
import {
  getPreviewSubscriptions,
  formatSubscriptionAmount,
  formatSubscriptionDate,
  todayDate,
} from "../utils/subscriptionPreviewStore";
import {
  getPreviewPayments,
  createPreviewPayment,
  getSubscriptionPaymentSummary,
  paymentMethods,
} from "../utils/paymentPreviewStore";
import type {
  PaymentForm,
  PaymentMethod,
  SubscriptionPayment,
} from "../types/payment.types";
import type {
  SchoolSubscription,
} from "../types/subscription.types";
const panel =
  "rounded-xl border border-gray-200 bg-white shadow-sm";
const primary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#27348b] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#202b75] disabled:opacity-50";
const secondary =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50";
const field =
  "mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
function emptyForm(): PaymentForm {
  return {
    subscriptionId: "",
    amount: 0,
    paymentDate: todayDate(),
    paymentMethod: "Bank Transfer",
    transactionReference: "",
    remarks: "",
  };
}
export default function Payments() {
  const [schools] = useState(getPreviewSchools);
  const [initial] = useState(() => {
    try {
      return {
        subscriptions: getPreviewSubscriptions(),
        payments: getPreviewPayments(),
        error: "",
      };
    } catch {
      return {
        subscriptions: [] as SchoolSubscription[],
        payments: [] as SubscriptionPayment[],
        error: "Unable to read subscription or payment preview storage.",
      };
    }
  });
  const subscriptions = initial.subscriptions;
  const [payments, setPayments] = useState(
    initial.payments
  );
  const [search, setSearch] = useState("");
  const [method, setMethod] = useState("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [adding, setAdding] = useState(false);
  const [selected, setSelected] =
    useState<SubscriptionPayment | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState(initial.error);
  const [message, setMessage] = useState("");
  function schoolName(id: string) {
    return schools.find(
      school => school.id === id
    )?.name ?? "School unavailable";
  }
  function planName(id: string) {
    return subscriptions.find(
      item => item.id === id
    )?.planName ?? "Subscription unavailable";
  }
  const payableSubscriptions = subscriptions.filter(
    item =>
      !item.cancelledAt &&
      getSubscriptionPaymentSummary(
        item,
        payments
      ).outstanding > 0
  );
  const selectedSubscription = subscriptions.find(
    item => item.id === form.subscriptionId
  );
  const summary = selectedSubscription
    ? getSubscriptionPaymentSummary(
        selectedSubscription,
        payments
      )
    : undefined;
  const totalAmount = subscriptions
    .filter(item => !item.cancelledAt)
    .reduce(
      (sum, item) => sum + Math.round(item.amount * 100),
      0
    ) / 100;
  const totalCollected = payments.reduce(
    (sum, item) => sum + Math.round(item.amount * 100),
    0
  ) / 100;
  const outstanding = subscriptions
    .filter(item => !item.cancelledAt)
    .reduce(
      (sum, item) =>
        sum + Math.round(
          getSubscriptionPaymentSummary(
            item,
            payments
          ).outstanding * 100
        ),
      0
    ) / 100;
  const stats = [
    {
      label: "Subscription Amount",
      value: formatSubscriptionAmount(totalAmount),
      icon: IndianRupee,
    },
    {
      label: "Total Collected",
      value: formatSubscriptionAmount(totalCollected),
      icon: CheckCircle,
    },
    {
      label: "Outstanding Amount",
      value: formatSubscriptionAmount(outstanding),
      icon: Clock,
    },
    {
      label: "Payment Records",
      value: payments.length,
      icon: Wallet,
    },
  ];
  const filtered = payments.filter(item =>
    [
      item.receiptNumber,
      item.transactionReference,
      schoolName(item.schoolId),
      planName(item.subscriptionId),
    ].join(" ").toLowerCase()
      .includes(search.trim().toLowerCase()) &&
    (
      method === "All" ||
      method === "" ||
      item.paymentMethod === method
    )
  );
  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / pageSize)
  );
  const currentPage = Math.min(page, totalPages);
  function update<K extends keyof PaymentForm>(
    key: K,
    value: PaymentForm[K]
  ) {
    setForm(previous => ({
      ...previous,
      [key]: value,
    }));
    setError("");
  }
  function openAdd() {
    setForm(emptyForm());
    setError("");
    setMessage("");
    setAdding(true);
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!window.confirm(
      "Record this demonstration payment? Saved payments cannot be edited."
    )) return;
    try {
      createPreviewPayment(form);
      setPayments(getPreviewPayments());
      setAdding(false);
      setError("");
      setMessage("Payment recorded in preview.");
      setSearch("");
      setMethod("All");
      setPage(1);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to record payment."
      );
    }
  }
  const columns: DataTableColumn<SubscriptionPayment>[] = [
    {
      key: "receipt",
      header: "Receipt Number",
      render: row => (
        <div>
          <p className="font-medium text-gray-900">
            {row.receiptNumber}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {row.transactionReference || "No external reference"}
          </p>
        </div>
      ),
    },
    {
      key: "school",
      header: "School",
      render: row => (
        <div>
          <p className="font-medium text-gray-900">
            {schoolName(row.schoolId)}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {planName(row.subscriptionId)}
          </p>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      render: row =>
        formatSubscriptionAmount(row.amount),
    },
    {
      key: "date",
      header: "Payment Date",
      render: row =>
        formatSubscriptionDate(row.paymentDate),
    },
    {
      key: "method",
      header: "Payment Method",
      render: row => row.paymentMethod,
    },
    {
      key: "status",
      header: "Status",
      render: () => <StatusBadge status="Recorded" />,
    },
    {
      key: "actions",
      header: "Actions",
      render: row => (
        <ActionButtons
          onView={() => setSelected(row)}
        />
      ),
    },
  ];
  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments"
        description="Manage ERP subscription payment records."
        actions={
          <button
            type="button"
            className={primary}
            disabled={
              !!initial.error ||
              payableSubscriptions.length === 0
            }
            onClick={openAdd}
          >
            <Plus size={18} />
            Record Payment
          </button>
        }
      />
      <p className="text-xs text-gray-500">
        Demonstration records only. No money is collected
        and no official receipt is generated.
      </p>
      {message && (
        <p role="status"
          className="rounded-lg border border-green-200
            bg-white p-3 text-sm text-green-700">
          {message}
        </p>
      )}
      {error && !adding && (
        <p role="alert"
          className="rounded-lg border border-red-200
            bg-white p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <section className="grid grid-cols-1 gap-5
        sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(item => {
          const Icon = item.icon;
          return (
            <SummaryCard
              key={item.label}
              label={item.label}
              value={item.value}
              icon={<Icon size={22} />}
              iconClassName="text-blue-600"
              iconBackgroundClassName="bg-blue-50"
            />
          );
        })}
      </section>
      <p className="text-xs text-gray-500">
        Subscription amount and outstanding balance exclude
        cancelled subscriptions. Total collected includes all
        recorded payments, including cancelled subscriptions.
      </p>
      {payableSubscriptions.length === 0 && !initial.error && (
        <p className="rounded-lg border border-gray-200
          bg-white p-4 text-sm text-gray-600">
          No subscriptions have an outstanding balance.
          Assign a subscription before recording payments.
        </p>
      )}
      {/* Subscription balances */}
      <section className={panel}>
        <div className="border-b border-gray-200 p-5">
          <h2 className="text-lg font-semibold text-gray-900">
            Subscription Balances
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Track paid and outstanding subscription amounts.
          </p>
        </div>
        <div className="overflow-x-auto p-5">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-xs
              uppercase text-gray-500">
              <tr>
                {[
                  "School",
                  "Plan",
                  "Total",
                  "Paid",
                  "Balance",
                  "Status",
                ].map(label => (
                  <th key={label} className="whitespace-nowrap p-3">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {subscriptions
                .filter(item => !item.cancelledAt)
                .map(item => {
                  const balance =
                    getSubscriptionPaymentSummary(
                      item,
                      payments
                    );
                  return (
                    <tr key={item.id}>
                      <td className="p-3 font-medium text-gray-900">
                        {schoolName(item.schoolId)}
                      </td>
                      <td className="p-3">
                        {item.planName}
                      </td>
                      <td className="whitespace-nowrap p-3">
                        {formatSubscriptionAmount(balance.total)}
                      </td>
                      <td className="whitespace-nowrap p-3">
                        {formatSubscriptionAmount(balance.paid)}
                      </td>
                      <td className="whitespace-nowrap p-3">
                        {formatSubscriptionAmount(balance.outstanding)}
                      </td>
                      <td className="p-3">
                        <StatusBadge status={balance.status} />
                      </td>
                    </tr>
                  );
                })}
              {subscriptions.filter(
                item => !item.cancelledAt
              ).length === 0 && (
                <tr>
                  <td colSpan={6}
                    className="p-8 text-center text-gray-500">
                    No subscription balances available.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      {/* Payment history */}
      <section className={panel}>
        <div className="space-y-4 p-5">
          <h2 className="text-lg font-semibold text-gray-900">
            Payment History
          </h2>
          <div className="flex flex-col gap-3
            sm:flex-row sm:flex-wrap sm:items-center">
            <div className="w-full sm:max-w-xs">
              <SearchBar
                value={search}
                placeholder="Search payment records..."
                onChange={value => {
                  setSearch(value);
                  setPage(1);
                }}
              />
            </div>
            <FilterSelect
              value={method}
              options={paymentMethods}
              placeholder="All payment methods"
              onChange={value => {
                setMethod(value);
                setPage(1);
              }}
            />
            <button
              type="button"
              className={secondary}
              onClick={() => {
                setSearch("");
                setMethod("All");
                setPage(1);
              }}
            >
              <RotateCcw size={16} />
              Reset
            </button>
          </div>
          <div className="overflow-x-auto">
            <DataTable
              data={filtered.slice(
                (currentPage - 1) * pageSize,
                currentPage * pageSize
              )}
              columns={columns}
              rowKey={row => row.id}
              emptyState={
                <div className="py-10 text-center">
                  <Wallet size={30}
                    className="mx-auto mb-3 text-gray-400" />
                  <p className="text-sm font-medium text-gray-700">
                    No payments recorded
                  </p>
                  <p className="mt-1 text-sm text-gray-500">
                    Record a payment or change your filters.
                  </p>
                </div>
              }
            />
          </div>
        </div>
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filtered.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={value => {
            setPageSize(value);
            setPage(1);
          }}
        />
      </section>
      {/* Record payment dialog */}
      {adding && (
        <div className="fixed inset-0 z-[100]
          flex items-center justify-center bg-black/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-title"
            onKeyDown={event => {
              if (event.key === "Escape") {
                setAdding(false);
                setError("");
              }
            }}
            className="max-h-[90vh] w-full max-w-2xl
              overflow-y-auto rounded-xl bg-white shadow-lg"
          >
            <div className="flex items-center justify-between
              border-b border-gray-200 px-6 py-4">
              <h2 id="payment-title"
                className="text-lg font-semibold text-gray-900">
                Record Subscription Payment
              </h2>
              <button
                type="button"
                autoFocus
                aria-label="Close"
                onClick={() => {
                  setAdding(false);
                  setError("");
                }}
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={save}>
              <div className="space-y-5 p-6">
                <label className="block text-sm font-medium text-gray-700">
                  Select Subscription *
                  <select
                    required
                    value={form.subscriptionId}
                    className={field}
                    onChange={event => {
                      setForm(previous => ({
                        ...previous,
                        subscriptionId: event.target.value,
                        amount: 0,
                      }));
                      setError("");
                    }}
                  >
                    <option value="">Select Subscription</option>
                    {payableSubscriptions.map(item => (
                      <option key={item.id} value={item.id}>
                        {schoolName(item.schoolId)} - {item.planName}
                        {" - "}
                        {formatSubscriptionDate(item.startDate)}
                      </option>
                    ))}
                  </select>
                </label>
                {summary && (
                  <div className="grid grid-cols-1 gap-4
                    rounded-lg border border-gray-200
                    bg-gray-50 p-4 sm:grid-cols-3">
                    {[
                      ["Total Amount", summary.total],
                      ["Already Paid", summary.paid],
                      ["Outstanding", summary.outstanding],
                    ].map(([label, value]) => (
                      <div key={String(label)}>
                        <p className="text-xs text-gray-500">
                          {label}
                        </p>
                        <p className="mt-1 font-semibold text-gray-900">
                          {formatSubscriptionAmount(Number(value))}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
                <div className="grid grid-cols-1 gap-5
                  sm:grid-cols-2">
                  <label className="text-sm font-medium text-gray-700">
                    Payment Amount (INR) *
                    <input
                      required
                      type="number"
                      min="0.01"
                      step="0.01"
                      max={summary?.outstanding}
                      value={
                        Number.isNaN(form.amount)
                          ? ""
                          : form.amount
                      }
                      className={field}
                      onChange={event =>
                        update("amount", event.target.valueAsNumber)
                      }
                    />
                  </label>
                  <label className="text-sm font-medium text-gray-700">
                    Payment Date *
                    <input
                      required
                      type="date"
                      max={todayDate()}
                      value={form.paymentDate}
                      className={field}
                      onChange={event =>
                        update("paymentDate", event.target.value)
                      }
                    />
                  </label>
                  <label className="text-sm font-medium text-gray-700">
                    Payment Method *
                    <select
                      value={form.paymentMethod}
                      className={field}
                      onChange={event =>
                        update(
                          "paymentMethod",
                          event.target.value as PaymentMethod
                        )
                      }
                    >
                      {paymentMethods.map(value => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-sm font-medium text-gray-700">
                    Transaction Reference
                    {form.paymentMethod !== "Cash" ? " *" : ""}
                    <input
                      required={form.paymentMethod !== "Cash"}
                      maxLength={100}
                      value={form.transactionReference}
                      className={field}
                      onChange={event =>
                        update(
                          "transactionReference",
                          event.target.value
                        )
                      }
                    />
                  </label>
                </div>
                {summary && (
                  <button
                    type="button"
                    className={secondary}
                    onClick={() =>
                      update("amount", summary.outstanding)
                    }
                  >
                    Use Full Outstanding Amount
                  </button>
                )}
                <label className="block text-sm font-medium text-gray-700">
                  Remarks
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={form.remarks}
                    className={field}
                    onChange={event =>
                      update("remarks", event.target.value)
                    }
                  />
                </label>
                {error && (
                  <p role="alert" className="text-sm text-red-700">
                    {error}
                  </p>
                )}
                <p className="text-xs text-gray-500">
                  This records a demonstration payment only.
                  It does not verify bank transactions or initiate
                  a payment.
                </p>
              </div>
              <div className="flex justify-end gap-3
                border-t border-gray-200 px-6 py-4">
                <button
                  type="button"
                  className={secondary}
                  onClick={() => {
                    setAdding(false);
                    setError("");
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={primary}
                  disabled={!selectedSubscription}
                >
                  Record Payment
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {/* View payment details */}
      {selected && (
        <div className="fixed inset-0 z-[100]
          flex items-center justify-center bg-black/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-details-title"
            onKeyDown={event => {
              if (event.key === "Escape") setSelected(null);
            }}
            className="max-h-[90vh] w-full max-w-2xl
              overflow-y-auto rounded-xl bg-white shadow-lg"
          >
            <div className="flex items-center justify-between
              border-b border-gray-200 px-6 py-4">
              <h2 id="payment-details-title"
                className="text-lg font-semibold text-gray-900">
                Payment Details
              </h2>
              <button
                type="button"
                autoFocus
                aria-label="Close"
                onClick={() => setSelected(null)}
              >
                <X size={20} />
              </button>
            </div>
            <div className="space-y-5 p-6">
              <div className="rounded-lg border
                border-gray-200 bg-gray-50 p-5">
                <p className="text-sm text-gray-500">
                  Recorded Amount
                </p>
                <p className="mt-2 text-3xl font-bold text-gray-900">
                  {formatSubscriptionAmount(selected.amount)}
                </p>
              </div>
              <div className="grid grid-cols-1 gap-5
                sm:grid-cols-2">
                {[
                  ["Receipt Number", selected.receiptNumber],
                  ["School", schoolName(selected.schoolId)],
                  ["Subscription Plan", planName(selected.subscriptionId)],
                  ["Payment Date", formatSubscriptionDate(selected.paymentDate)],
                  ["Payment Method", selected.paymentMethod],
                  ["Transaction Reference", selected.transactionReference || "-"],
                  ["Remarks", selected.remarks || "-"],
                ].map(([label, value]) => (
                  <div key={label}>
                    <p className="text-xs text-gray-500">
                      {label}
                    </p>
                    <p className="mt-1 break-words text-sm
                      font-medium text-gray-900">
                      {value}
                    </p>
                  </div>
                ))}
              </div>
              <p className="text-xs text-gray-500">
                Preview record. Not an official tax invoice or receipt.
              </p>
            </div>
            <div className="flex justify-end
              border-t border-gray-200 px-6 py-4">
              <button
                type="button"
                className={secondary}
                onClick={() => setSelected(null)}
              >
                Close
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}