"use client";

import { useId } from "react";
import { Icon } from "./icons";

type Month = { label: string; amount: number };

export function PaymentTrend({ months }: { months: Month[] }) {
  const gradient = useId().replace(/:/g, "");
  const max = Math.max(1, ...months.map(month => month.amount));
  const points = months.map((month, index) => ({
    x: 8 + index * 584 / Math.max(1, months.length - 1),
    y: 148 - (month.amount / max) * 122,
  }));
  const line = points.length ? points.slice(1).reduce((path, point, index) => {
    const previous = points[index];
    const middle = (previous.x + point.x) / 2;
    return path + ` C${middle} ${previous.y}, ${middle} ${point.y}, ${point.x} ${point.y}`;
  }, `M${points[0].x} ${points[0].y}`) : "";
  const area = points.length ? line + ` L${points[points.length - 1].x} 160 L${points[0].x} 160 Z` : "";
  const hasPayments = months.some(month => month.amount > 0);
  const format = (amount: number) => "₦" + (amount / 100).toLocaleString("en-NG", { maximumFractionDigits: 2 });
  return <div className="payment-trend">
    <div className="trend-plot" role="img" aria-label={months.map(month => month.label + ": " + format(month.amount)).join(", ")}>
      <svg viewBox="0 0 600 160" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1"><stop stopColor="var(--purple)" stopOpacity=".23"/><stop offset="1" stopColor="var(--purple)" stopOpacity="0"/></linearGradient></defs>
        {[26, 67, 108, 149].map(y => <path key={y} d={`M0 ${y} H600`} className="trend-grid"/>)}
        {hasPayments && <><path d={area} fill={`url(#${gradient})`}/>
          <path d={line} className="trend-line" vectorEffect="non-scaling-stroke"/></>}
      </svg>
      {!hasPayments && <div className="trend-empty"><Icon name="chart" size={16}/> No payments in this period</div>}
    </div>
    <div className="trend-months" aria-hidden="true">{months.map(month => <span key={month.label}>{month.label}</span>)}</div>
    <ul className="sr-only">{months.map(month => <li key={month.label}>{month.label}: {format(month.amount)}</li>)}</ul>
  </div>;
}
