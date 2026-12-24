"use client";

import {
  FUNNEL_PERIODS,
  ratio,
  type Funnel,
  type FunnelPeriod,
} from "@trackr/domain";
import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatPercent } from "@/lib/overview";

const PERIODS = Object.entries(FUNNEL_PERIODS) as [
  FunnelPeriod,
  (typeof FUNNEL_PERIODS)[FunnelPeriod],
][];

/** Applications sent in the chosen period, and how far those got. */
export function Figures({
  funnels,
}: {
  funnels: Record<FunnelPeriod, Funnel>;
}) {
  const [period, setPeriod] = useState<FunnelPeriod>("all");
  const { applications, responses, interviews, offers } = funnels[period];
  const reached = [
    { label: "heard back", count: responses },
    { label: "interviewed", count: interviews },
    { label: offers === 1 ? "offer" : "offers", count: offers },
  ];

  return (
    // On phones the parts join the title's row: the period beside it, then the figures.
    <div className="contents sm:flex sm:flex-wrap sm:items-center sm:gap-x-6 sm:gap-y-3">
      <ul
        aria-label="How far your applications got"
        className="flex items-baseline gap-x-6 max-sm:order-last max-sm:w-full max-sm:justify-between max-sm:gap-x-3"
      >
        <Figure count={applications} label="sent" />
        {reached.map(({ label, count }) => (
          <Figure
            key={label}
            count={count}
            label={label}
            share={formatPercent(ratio(count, applications))}
          />
        ))}
      </ul>
      <Select
        value={period}
        onValueChange={(value) => setPeriod(value as FunnelPeriod)}
      >
        <SelectTrigger size="sm" aria-label="Sent during">
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="end">
          {PERIODS.map(([id, { label }]) => (
            <SelectItem key={id} value={id}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function Figure({
  count,
  label,
  share,
}: {
  count: number;
  label: string;
  share?: string;
}) {
  return (
    <li className="flex items-baseline gap-1.5 max-sm:flex-col max-sm:gap-0">
      <span className="text-2xl font-semibold tracking-tight tabular-nums">
        {count}
      </span>{" "}
      <span>{label}</span>{" "}
      {share && (
        <span className="font-condensed text-xs font-medium text-muted-foreground tabular-nums">
          {share}
          <span className="sr-only"> of sent</span>
        </span>
      )}
    </li>
  );
}
