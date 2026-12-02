import { Panel, fmt } from "@/components/admin-ui";
import { BANKS, bankName } from "@/lib/banks";
import { listWatchlist } from "@/server/admin";
import { requireStaff } from "@/server/staff-auth";
import { removeWatchlistAction } from "../../actions";
import AddWatchlistForm from "./AddWatchlistForm";

const SOURCE: Record<string, string> = { seed: "外部通報", review: "審核確認", manual: "人工新增" };

export default async function WatchlistPage() {
  await requireStaff();
  const list = listWatchlist();
  return (
    <div className="grid lg:grid-cols-[1fr_320px] gap-4 items-start">
      <Panel title={`警示帳戶（${list.length}）`}>
        <table className="w-full text-sm">
          <thead className="text-xs text-slate-500 text-left">
            <tr>
              <th className="font-normal py-1">帳戶</th>
              <th className="font-normal">原因</th>
              <th className="font-normal">來源</th>
              <th className="font-normal">建立</th>
              <th />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {list.map((w) => (
              <tr key={`${w.bank_code}-${w.account_no}`}>
                <td className="py-2">
                  <div className="font-mono">{w.bank_code}-{w.account_no}</div>
                  <div className="text-[11px] text-slate-400">{bankName(w.bank_code)}</div>
                </td>
                <td className="text-slate-600 max-w-xs">{w.reason}</td>
                <td className="text-xs">{SOURCE[w.source] ?? w.source}</td>
                <td className="text-xs text-slate-500">
                  {fmt(w.created_at)}
                  {w.staff_name && <div>{w.staff_name}</div>}
                </td>
                <td className="text-right">
                  <form action={removeWatchlistAction.bind(null, w.bank_code, w.account_no)}>
                    <button className="text-xs text-slate-400 hover:text-red-600">移除</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
      <Panel title="新增警示帳戶">
        <AddWatchlistForm banks={BANKS} />
      </Panel>
    </div>
  );
}
