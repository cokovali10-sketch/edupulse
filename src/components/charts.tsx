"use client";

import React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useTheme } from "@/components/providers";

function useChartPalette() {
  const { theme, concept } = useTheme();
  const isLight = theme === "light";
  const presets = {
    aurora: {
      primary: "#8875FF",
      secondary: "#65DDF2",
      accent: "#A7D9FF",
      success: "#34D399",
      warning: "#FBBF24",
      danger: "#FB7185",
      muted: "#929BB0",
      grid: "rgba(42, 50, 74, 0.65)",
      cursor: "rgba(136, 117, 255, 0.09)",
      tooltipBg: "rgba(16, 21, 35, 0.96)",
      tooltipBorder: "rgba(167, 217, 255, 0.16)",
      text: "#F4F5FC",
      label: "#A8B0C6",
    },
    cosmic: {
      primary: "#A78BFA",
      secondary: "#E879F9",
      accent: "#E8D5AD",
      success: "#4ADE80",
      warning: "#E8D5AD",
      danger: "#FB7185",
      muted: "#9486A8",
      grid: "rgba(62, 45, 84, 0.65)",
      cursor: "rgba(167, 139, 250, 0.1)",
      tooltipBg: "rgba(26, 18, 37, 0.96)",
      tooltipBorder: "rgba(232, 213, 173, 0.18)",
      text: "#F6F2FA",
      label: "#BAACCC",
    },
    arctic: {
      primary: "#72E4E8",
      secondary: "#629CFF",
      accent: "#9FFFD4",
      success: "#9FFFD4",
      warning: "#FBBF24",
      danger: "#FF8A80",
      muted: "#92A8B2",
      grid: "rgba(38, 62, 76, 0.65)",
      cursor: "rgba(114, 228, 232, 0.09)",
      tooltipBg: "rgba(16, 27, 35, 0.96)",
      tooltipBorder: "rgba(114, 228, 232, 0.18)",
      text: "#F1FAFC",
      label: "#A0BAC4",
    },
  }[concept];

  return {
    isLight,
    primary: isLight ? "#5B4CE6" : presets.primary,
    secondary: isLight ? "#0891B2" : presets.secondary,
    accent: isLight ? "#4338CA" : presets.accent,
    success: isLight ? "#059669" : presets.success,
    warning: isLight ? "#B4780C" : presets.warning,
    danger: isLight ? "#E11D48" : presets.danger,
    muted: isLight ? "#64748B" : presets.muted,
    grid: isLight ? "rgba(15, 23, 42, 0.08)" : presets.grid,
    cursor: isLight ? "rgba(91, 76, 230, 0.07)" : presets.cursor,
    tooltipStyle: {
      borderRadius: 14,
      border: isLight ? "1px solid #D6DEEE" : `1px solid ${presets.tooltipBorder}`,
      background: isLight ? "rgba(255, 255, 255, 0.97)" : presets.tooltipBg,
      color: isLight ? "#0F172A" : presets.text,
      boxShadow: isLight ? "0 16px 40px -18px rgba(15, 23, 42, 0.14)" : "0 20px 50px -20px rgba(0, 0, 0, 0.78)",
      fontSize: 12,
    } as React.CSSProperties,
    labelStyle: {
      color: isLight ? "#475569" : presets.label,
      marginBottom: 4,
      fontWeight: 600,
    } as React.CSSProperties,
  };
}

function shortDate(s: string) {
  const str = String(s);
  if (/^\d{4}-\d{2}$/.test(str)) {
    const [y, m] = str.split("-");
    return `${m}.${y.slice(2)}`;
  }
  const parts = str.slice(0, 10).split("-");
  return parts.length === 3 ? `${parts[2]}.${parts[1]}` : str;
}

export function ActivityChart({
  data,
}: {
  data: { date: string; label?: string; present: number; late: number; absent: number }[];
}) {
  const P = useChartPalette();
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
          <defs>
            <linearGradient id="gPresent" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={P.success} stopOpacity={0.42} />
              <stop offset="100%" stopColor={P.success} stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="gLate" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={P.warning} stopOpacity={0.36} />
              <stop offset="100%" stopColor={P.warning} stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="gAbsent" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={P.danger} stopOpacity={0.36} />
              <stop offset="100%" stopColor={P.danger} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={P.grid} vertical={false} />
          <XAxis dataKey="date" tickFormatter={shortDate} tickLine={false} axisLine={false} minTickGap={20} tick={{ fill: P.muted, fontSize: 11 }} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={44} tick={{ fill: P.muted, fontSize: 11 }} />
          <Tooltip contentStyle={P.tooltipStyle} labelStyle={P.labelStyle} labelFormatter={(v) => `Период: ${v}`} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
          <Area type="monotone" dataKey="present" name="Присутствовали" stroke={P.success} strokeWidth={2.2} fill="url(#gPresent)" />
          <Area type="monotone" dataKey="late" name="Опоздали" stroke={P.warning} strokeWidth={2} fill="url(#gLate)" />
          <Area type="monotone" dataKey="absent" name="Пропустили" stroke={P.danger} strokeWidth={2} fill="url(#gAbsent)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function XpTrendChart({ data, name = "Начислено XP" }: { data: { date: string; label?: string; xp: number }[]; name?: string }) {
  const P = useChartPalette();
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="gXpTrend" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={P.primary} stopOpacity={0.45} />
              <stop offset="60%" stopColor={P.accent} stopOpacity={0.14} />
              <stop offset="100%" stopColor={P.accent} stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={P.grid} vertical={false} />
          <XAxis dataKey="date" tickFormatter={shortDate} tickLine={false} axisLine={false} minTickGap={18} tick={{ fill: P.muted, fontSize: 11 }} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={44} tick={{ fill: P.muted, fontSize: 11 }} />
          <Tooltip contentStyle={P.tooltipStyle} labelStyle={P.labelStyle} labelFormatter={(v) => `Дата: ${v}`} />
          <Area type="monotone" dataKey="xp" name={name} stroke={P.accent} strokeWidth={2.5} fill="url(#gXpTrend)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function LevelDistributionChart({ data }: { data: { level: number; name: string; students: number }[] }) {
  const P = useChartPalette();
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
          <defs>
            <linearGradient id="gLevel" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={P.accent} />
              <stop offset="100%" stopColor={P.primary} stopOpacity={0.65} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={P.grid} vertical={false} />
          <XAxis dataKey="level" tickLine={false} axisLine={false} tick={{ fill: P.muted, fontSize: 11 }} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} tick={{ fill: P.muted, fontSize: 11 }} />
          <Tooltip
            contentStyle={P.tooltipStyle}
            labelStyle={P.labelStyle}
            cursor={{ fill: P.cursor }}
            labelFormatter={(v) => `Уровень ${v}`}
            formatter={(value: unknown, _name: unknown, item: unknown) => {
              const row = (item as { payload?: { name?: string } })?.payload;
              return [`${value} учен.`, row?.name ?? "Учеников"];
            }}
          />
          <Bar dataKey="students" name="Учеников" fill="url(#gLevel)" radius={[8, 8, 2, 2]} maxBarSize={38} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ReportDailyChart({ data }: { data: { date: string; present: number; late: number; absent: number; excused: number; rate: number }[] }) {
  const P = useChartPalette();
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={P.grid} vertical={false} />
          <XAxis dataKey="date" tickFormatter={shortDate} tickLine={false} axisLine={false} minTickGap={18} tick={{ fill: P.muted, fontSize: 11 }} />
          <YAxis yAxisId="left" allowDecimals={false} tickLine={false} axisLine={false} width={40} tick={{ fill: P.muted, fontSize: 11 }} />
          <YAxis yAxisId="right" orientation="right" domain={[0, 100]} unit="%" tickLine={false} axisLine={false} width={42} tick={{ fill: P.muted, fontSize: 11 }} />
          <Tooltip contentStyle={P.tooltipStyle} labelStyle={P.labelStyle} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Bar yAxisId="left" dataKey="present" name="Присутствовали" stackId="a" fill={P.success} radius={[0, 0, 0, 0]} />
          <Bar yAxisId="left" dataKey="late" name="Опоздали" stackId="a" fill={P.warning} />
          <Bar yAxisId="left" dataKey="excused" name="Уважит." stackId="a" fill={P.accent} />
          <Bar yAxisId="left" dataKey="absent" name="Пропустили" stackId="a" fill={P.danger} radius={[6, 6, 0, 0]} />
          <Line yAxisId="right" type="monotone" dataKey="rate" name="Посещаемость %" stroke={P.primary} strokeWidth={2.5} dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export const ReportTrendChart = ReportDailyChart;

export function XpSourceChart({ data }: { data: { source: string; label?: string; amount: number }[] }) {
  const P = useChartPalette();
  const colors = [P.primary, P.accent, P.success, P.warning, P.secondary, P.danger];
  const filtered = data.filter((d) => d.amount > 0);
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={filtered} layout="vertical" margin={{ top: 8, right: 16, left: 10, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={P.grid} horizontal={false} />
          <XAxis type="number" tickLine={false} axisLine={false} tick={{ fill: P.muted, fontSize: 11 }} />
          <YAxis type="category" dataKey="label" width={120} tickLine={false} axisLine={false} tick={{ fill: P.muted, fontSize: 11 }} />
          <Tooltip contentStyle={P.tooltipStyle} labelStyle={P.labelStyle} cursor={{ fill: P.cursor }} formatter={(v: unknown) => [`${v} XP`, "Начислено"]} />
          <Bar dataKey="amount" radius={[0, 8, 8, 0]} maxBarSize={22}>
            {filtered.map((_d, i) => (
              <Cell key={i} fill={colors[i % colors.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function GroupRateChart({ data }: { data: { group?: string; name?: string; rate: number }[] }) {
  const P = useChartPalette();
  const normalized = data.map((d) => ({ ...d, label: d.group ?? d.name ?? "—" }));
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={normalized} layout="vertical" margin={{ top: 4, right: 20, left: 10, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={P.grid} horizontal={false} />
          <XAxis type="number" domain={[0, 100]} unit="%" tickLine={false} axisLine={false} tick={{ fill: P.muted, fontSize: 11 }} />
          <YAxis type="category" dataKey="label" width={120} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: P.muted }} />
          <Tooltip contentStyle={P.tooltipStyle} labelStyle={P.labelStyle} cursor={{ fill: P.cursor }} formatter={(v: unknown) => [`${v}%`, "Посещаемость"]} />
          <Bar dataKey="rate" radius={[0, 8, 8, 0]} maxBarSize={20}>
            {normalized.map((entry, idx) => (
              <Cell key={idx} fill={entry.rate >= 85 ? P.success : entry.rate >= 65 ? P.warning : P.danger} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StatusDonutChart({ data }: { data: { key: string; label: string; value: number }[] }) {
  const P = useChartPalette();
  const colors: Record<string, string> = {
    ABSENT: P.danger,
    LATE: P.warning,
    EXCUSED: P.accent,
    PRESENT: P.success,
  };
  const filtered = data.filter((d) => d.value > 0);
  if (!filtered.length) {
    return <p className="py-10 text-center text-xs text-muted">За выбранный период отклонений не зафиксировано</p>;
  }
  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={filtered} dataKey="value" nameKey="label" innerRadius={48} outerRadius={76} paddingAngle={4} stroke="none">
            {filtered.map((d, i) => (
              <Cell key={i} fill={colors[d.key] || P.primary} />
            ))}
          </Pie>
          <Tooltip contentStyle={P.tooltipStyle} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SessionCompareChart({
  data,
}: {
  data: { label: string; group_name: string; present: number; late: number; absent: number }[];
}) {
  const P = useChartPalette();
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={P.grid} vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: P.muted, fontSize: 11 }} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} tick={{ fill: P.muted, fontSize: 11 }} />
          <Tooltip
            contentStyle={P.tooltipStyle}
            labelStyle={P.labelStyle}
            cursor={{ fill: P.cursor }}
            labelFormatter={(_v, payload) => {
              const p = payload?.[0]?.payload as { label?: string; group_name?: string } | undefined;
              return p ? `${p.label} · ${p.group_name}` : "";
            }}
          />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="present" name="Присутствовали" stackId="s" fill={P.success} />
          <Bar dataKey="late" name="Опоздали" stackId="s" fill={P.warning} />
          <Bar dataKey="absent" name="Пропустили" stackId="s" fill={P.danger} radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
