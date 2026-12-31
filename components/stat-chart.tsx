"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Table } from "lucide-react";

export function StatChart({
  title,
  summary,
  data,
  color = "#e1306c",
}: {
  title: string;
  summary: string;
  data: Array<{ label: string; count: number }>;
  color?: string;
}) {
  const [showTable, setShowTable] = useState(false);

  return (
    <section className="sketch-card-static p-5 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold tracking-tight">{title}</h3>
          <p className="mt-1 text-xs text-ink-soft">{summary}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowTable((v) => !v)}
          className="sketch-btn shrink-0 bg-paper-elevated px-3 py-1.5 text-xs"
          aria-pressed={showTable}
        >
          <Table className="h-3.5 w-3.5" />
          {showTable ? "Chart" : "Table"}
        </button>
      </div>

      {data.length === 0 ? (
        <div className="py-10 text-center text-sm text-ink-faint font-mono">
          No dated records available in this export.
        </div>
      ) : showTable ? (
        <div className="overflow-x-auto rounded-lg border border-ink/30">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-paper-muted border-b border-ink/20">
              <tr>
                <th className="px-3 py-2">Period</th>
                <th className="px-3 py-2 text-right">Count</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row) => (
                <tr key={row.label} className="border-b border-dashed border-ink/15 last:border-0">
                  <td className="px-3 py-2">{row.label}</td>
                  <td className="px-3 py-2 text-right font-semibold">{row.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="h-60 w-full" role="img" aria-label={`${title}: ${summary}`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="4 4" stroke="var(--rule-color)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: "var(--ink-soft)", fontSize: 11 }}
                axisLine={{ stroke: "var(--ink-faint)" }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: "var(--ink-soft)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: "var(--highlight-amber)" }}
                contentStyle={{
                  backgroundColor: "var(--bg-elevated)",
                  border: "2px solid var(--ink-primary)",
                  borderRadius: "10px",
                  boxShadow: "3px 3px 0px var(--ink-primary)",
                  fontSize: "12px",
                }}
              />
              <Bar dataKey="count" fill={color} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
