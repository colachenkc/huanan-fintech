import { Panel, fmt } from "@/components/admin-ui";
import { EVIDENCE_POINTS, CARE_QUESTIONS } from "@/server/fraud/care";
import { db } from "@/server/db";
import { getTrustCheck, trustCheckUpdatedAt } from "@/server/settings";
import { requireStaff } from "@/server/staff-auth";
import { limitsFor } from "@/server/transfer/guards";
import TrustCheckForm from "./TrustCheckForm";

export default async function SettingsPage() {
  await requireStaff();
  const setting = getTrustCheck();
  const updated = trustCheckUpdatedAt();
  const staffName = updated?.updated_by
    ? ((db().prepare("SELECT name FROM staff WHERE id = ?").get(updated.updated_by) as { name: string } | undefined)?.name ?? null)
    : null;
  const customers = (db().prepare("SELECT username, name, age FROM users ORDER BY age DESC").all() as { username: string; name: string; age: number }[]).map((u) => ({
    name: u.name,
    age: u.age,
    single: limitsFor(u).nonDesignated.single,
  }));
  const trust = CARE_QUESTIONS.trust;

  return (
    <div className="grid lg:grid-cols-[1fr_380px] gap-6 items-start">
      <Panel title="新收款人信任確認">
        <p className="text-sm text-neutral-600 leading-relaxed mb-5">
          客戶第一次轉帳給某個帳戶、而且金額較大時，小燈會在驗證碼頁先問「您和收款人熟嗎？」。客戶回答不熟時，小燈會請他上傳和對方的對話截圖來判讀；也可以選擇略過，但風險分數會提高。
          {updated && (
            <span className="block text-xs text-neutral-400 mt-2">
              上次修改：{fmt(updated.updated_at)}
              {staffName && `・${staffName}`}
            </span>
          )}
        </p>
        <TrustCheckForm enabled={setting.enabled} percent={setting.percent} customers={customers} />
      </Panel>

      <Panel title="計分方式">
        <div className="text-sm space-y-4">
          <div>
            <div className="font-semibold text-neutral-800">{trust.text}</div>
            <ul className="mt-1.5 space-y-1">
              {trust.options.map((o) => (
                <li key={o.id} className="flex justify-between gap-3 text-neutral-600">
                  <span>{o.label}</span>
                  <span className="tabular-nums shrink-0 font-medium">{o.points ? `+${o.points}` : "0"}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="font-semibold text-neutral-800">回答不熟時的對話截圖</div>
            <ul className="mt-1.5 space-y-1 text-neutral-600">
              {[
                ["小燈判讀為高風險", EVIDENCE_POINTS.high],
                ["小燈判讀為中風險", EVIDENCE_POINTS.medium],
                ["小燈判讀為低風險", EVIDENCE_POINTS.low],
                ["略過，不上傳", EVIDENCE_POINTS.skipped],
              ].map(([k, v]) => (
                <li key={k} className="flex justify-between gap-3">
                  <span>{k}</span>
                  <span className="tabular-nums shrink-0 font-medium">{v ? `+${v}` : "0"}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-neutral-500 leading-relaxed">
            分數加進這筆轉帳的金流評分，60 分以上暫停交由專員審核。回答只會讓風險升高，不會降低（詐騙集團常教被害人怎麼回答）。
          </p>
        </div>
      </Panel>
    </div>
  );
}
