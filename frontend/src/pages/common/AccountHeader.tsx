// "Whose account is this" card used on the header menu pages.
import DotsLoader from "../../components/common/DotsLoader";
import { initialsOf, roleTitle, type AccountState } from "./useMyAccount";

export function AccountHeader({ account, large = false }: { account: AccountState; large?: boolean }) {
  const card = `mb-6 flex items-center gap-4 rounded-2xl bg-white shadow-sm ${large ? "p-6" : "p-4"}`;

  if (account.error) {
    return (
      <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-red-50 p-4 text-[14px] text-red-700">
        <span>{account.error}</span>
        <button type="button" onClick={account.reload} className="font-semibold underline">Try again</button>
      </div>
    );
  }

  if (!account.data) {
    return <div className={card}><DotsLoader size="sm" label="Loading your account" /></div>;
  }

  const user = account.data;
  return (
    <div className={card}>
      <div className={`flex shrink-0 items-center justify-center rounded-full bg-[#27348b] font-bold text-white ${large ? "h-16 w-16 text-[22px]" : "h-11 w-11 text-[15px]"}`}>
        {initialsOf(user.full_name)}
      </div>
      <div className="min-w-0">
        <div className={`truncate font-bold text-gray-900 ${large ? "text-[20px]" : "text-[16px]"}`}>{user.full_name}</div>
        <div className="truncate text-[14px] text-gray-500">
          {roleTitle(user)} · {user.username}
        </div>
      </div>
    </div>
  );
}
