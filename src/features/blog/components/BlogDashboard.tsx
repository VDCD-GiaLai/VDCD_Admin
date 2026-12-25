"use client";

import { Spinner } from "@/components/ui";
import { useBlogStats } from "../api";

const rate = (part: number, total: number) =>
  total ? `${Math.round((part / total) * 100)}%` : "–";

const CARD = "rounded-lg border border-border bg-surface p-4 shadow-sm";

function Bars({ rows }: { rows: { label: string; value: number }[] }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <div className="flex flex-col gap-2">
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[8rem_1fr_3rem] items-center gap-2 text-sm">
          <span className="truncate text-text-muted" title={r.label}>
            {r.label}
          </span>
          <div className="h-2 rounded bg-surface-muted">
            <div className="h-2 rounded bg-primary" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
          <span className="text-right text-text">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

export function BlogDashboard() {
  const { data, isError } = useBlogStats();
  if (isError) {
    return <p className="py-12 text-center text-sm text-danger">Không tải được số liệu</p>;
  }
  if (!data) {
    return (
      <div className="flex justify-center py-12">
        <Spinner size="lg" />
      </div>
    );
  }

  const { funnel } = data;
  const metrics = [
    { label: "AI đã soạn", value: data.drafted },
    { label: "Đã đăng", value: data.published },
    {
      label: "Tỉ lệ duyệt",
      value: rate(data.published, data.published + data.rejected),
      note: `${data.published} nhận, ${data.rejected} từ chối`,
    },
    {
      label: "Chờ duyệt",
      value: data.waiting,
      note: data.waiting ? `lâu nhất ${data.oldestWaitingDays} ngày` : undefined,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-text-muted">{data.days} ngày qua, tính trên bài AI soạn</p>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {metrics.map((m) => (
          <div key={m.label} className={CARD}>
            <p className="text-xs text-text-muted">{m.label}</p>
            <p className="mt-1 text-2xl font-semibold text-text">{m.value}</p>
            {m.note && <p className="text-xs text-text-muted">{m.note}</p>}
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className={CARD}>
          <h2 className="mb-3 text-sm font-semibold text-text">Lý do từ chối</h2>
          {data.reasons.length ? (
            <Bars rows={data.reasons.map((r) => ({ label: r.reason, value: r.total }))} />
          ) : (
            <p className="text-sm text-text-muted">Chưa từ chối bài nào</p>
          )}
        </section>
        <section className={CARD}>
          <h2 className="mb-3 text-sm font-semibold text-text">Chuyển đổi</h2>
          <Bars
            rows={[
              { label: "Lượt đọc", value: funnel.views },
              { label: "Bấm liên kết", value: funnel.clicks },
              { label: "Gửi liên hệ", value: funnel.contacts },
            ]}
          />
          <p className="mt-2 text-xs text-text-muted">
            Bấm {rate(funnel.clicks, funnel.views)} lượt đọc, liên hệ{" "}
            {rate(funnel.contacts, funnel.clicks)} lượt bấm
          </p>
        </section>
      </div>

      <section className={`${CARD} overflow-x-auto`}>
        <h2 className="mb-3 text-sm font-semibold text-text">Theo nguồn tin</h2>
        {data.sources.length ? (
          <table className="w-full min-w-[520px] text-right text-sm">
            <thead className="border-b border-border text-xs text-text-muted">
              <tr>
                <th className="py-2 text-left">Nguồn</th>
                <th>Soạn</th>
                <th>Đăng</th>
                <th>Tỉ lệ duyệt</th>
                <th>Lượt đọc</th>
              </tr>
            </thead>
            <tbody>
              {data.sources.map((s) => (
                <tr key={s.name} className="border-b border-border last:border-b-0">
                  <td className="py-2 text-left text-text">{s.name}</td>
                  <td>{s.drafted}</td>
                  <td>{s.published}</td>
                  <td>{rate(s.published, s.published + s.rejected)}</td>
                  <td>{s.views}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-sm text-text-muted">Chưa có bài AI soạn trong kỳ</p>
        )}
      </section>
    </div>
  );
}
