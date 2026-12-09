"use client";

import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { BudgetCategory } from "@/lib/budget/estimate";
import { formatINR } from "@/lib/format";

type Row = { label: string; short: string; amount: number; share: number };

function ChartTooltip({ active, payload }: { active?: boolean; payload?: { payload: Row }[] }) {
  const row = active ? payload?.[0]?.payload : undefined;
  if (!row) return null;
  return (
    <div className="rounded-xl border bg-popover px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-popover-foreground">{row.label}</p>
      <p className="tabular mt-0.5 text-muted-foreground">
        {formatINR(row.amount)} · {Math.round(row.share * 100)}% of the total
      </p>
    </div>
  );
}

/** Ranked horizontal bars, one hue: compares the 8 categories with each other. */
export function BudgetChart({ categories, total }: { categories: BudgetCategory[]; total: number }) {
  const rows: Row[] = [...categories]
    .sort((a, b) => b.amount - a.amount)
    .map((c) => ({ label: c.label, short: c.short, amount: c.amount, share: total ? c.amount / total : 0 }));
  const max = Math.max(1, ...rows.map((r) => r.amount));
  const summary = rows.map((r) => `${r.label} ${formatINR(r.amount)}`).join(", ");

  return (
    <figure className="m-0" aria-label={`Estimated cost by category, largest first: ${summary}.`}>
      <div className="h-[296px] w-full" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 68, bottom: 0, left: 0 }} barCategoryGap={8}>
            <XAxis type="number" hide domain={[0, max]} />
            <YAxis
              type="category"
              dataKey="short"
              width={96}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
            />
            <Tooltip cursor={{ fill: "var(--muted)", opacity: 0.6 }} content={<ChartTooltip />} isAnimationActive={false} />
            <Bar dataKey="amount" fill="var(--chart-1)" radius={[0, 4, 4, 0]} barSize={18} animationDuration={600}>
              <LabelList
                dataKey="amount"
                position="right"
                offset={8}
                formatter={(v) => formatINR(Number(v))}
                style={{ fill: "var(--foreground)", fontSize: 12, fontVariantNumeric: "tabular-nums" }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
