import { dayLabel, inRange, monthBounds, monthShortLabel, shiftDays, weekBounds, type DateRange, type LapakPeriod } from "./lapak-periods";

type DailyChartValue = { date: string; revenue: number; profit: number; cost?: number };

export type DashboardBar = DateRange & {
  label: string;
  rangeLabel: string;
  revenue: number;
  profit: number;
  cost: number;
};

const maxBars = 12;
const monthIndex = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
const yearAt = (index: number) => String(Math.floor(index / 12)).padStart(4, "0");
const monthAt = (index: number) => `${yearAt(index)}-${String((index % 12) + 1).padStart(2, "0")}`;

/** Keep all history in at most twelve calendar buckets. */
function historyBuckets(points: readonly DailyChartValue[]) {
  if (!points.length) return [];
  let first = Infinity;
  let last = -Infinity;
  for (const { date } of points) {
    const month = monthIndex(date);
    first = Math.min(first, month);
    last = Math.max(last, month);
  }

  const quarterCount = Math.floor(last / 3) - Math.floor(first / 3) + 1;
  const yearCount = Math.floor(last / 12) - Math.floor(first / 12) + 1;
  const unit = last - first + 1 <= maxBars ? 1 : quarterCount <= maxBars ? 3 : 12;
  const step = unit === 12 ? 12 * Math.ceil(yearCount / maxBars) : unit;
  const buckets: (DateRange & { label: string })[] = [];
  for (let start = first - (first % unit); start <= last; start += step) {
    const end = Math.min(start + step - 1, last + unit - 1 - (last % unit));
    const year = yearAt(start);
    const label = unit === 1
      ? monthShortLabel(monthAt(start)).replace(` ${year}`, ` ’${year.slice(-2)}`)
      : unit === 3
        ? `Q${Math.floor((start % 12) / 3) + 1} ’${year.slice(-2)}`
        : year === yearAt(end) ? year : `${year}–${yearAt(end)}`;
    buckets.push({ from: `${monthAt(start)}-01`, to: monthBounds(monthAt(end)).to, label });
  }
  return buckets;
}

/** Aggregate the selected range without changing the daily data used by reports and tables. */
export function buildDashboardBars(points: readonly DailyChartValue[], period: LapakPeriod, range: DateRange | null): DashboardBar[] {
  const buckets = range ? [] : historyBuckets(points);
  if (range) {
    for (let from = range.from; from && from <= range.to;) {
      const weekEnd = period === "Bulanan" ? weekBounds(from).to : from;
      const to = weekEnd >= from && weekEnd < range.to ? weekEnd : range.to;
      const label = period === "Bulanan" && from !== to
        ? `${Number(from.slice(8, 10))}–${Number(to.slice(8, 10))}`
        : `${Number(from.slice(8, 10))}/${Number(from.slice(5, 7))}`;
      buckets.push({ from, to, label });
      if (to === range.to) break;
      from = shiftDays(to, 1);
    }
  }
  return buckets.map((bucket) => {
    let revenue = 0;
    let profit = 0;
    let cost = 0;
    for (const point of points) {
      if (!inRange(point.date, bucket)) continue;
      revenue += point.revenue;
      profit += point.profit;
      cost += point.cost ?? 0;
    }
    const rangeLabel = bucket.from === bucket.to
      ? dayLabel(bucket.from)
      : `${dayLabel(bucket.from)} – ${dayLabel(bucket.to)}`;
    return { ...bucket, rangeLabel, revenue, profit, cost };
  });
}
