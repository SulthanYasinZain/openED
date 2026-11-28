export type ClassColorTokens = {
  card: string;
  accent: string;
  title: string;
  meta: string;
  dot: string;
};

const PALETTE: readonly ClassColorTokens[] = [
  {
    card: "border-blue-200/80 bg-blue-50/90 hover:bg-blue-100/80 dark:border-blue-900/70 dark:bg-blue-950/45 dark:hover:bg-blue-950/70",
    accent: "bg-blue-600",
    title: "text-blue-950 dark:text-blue-50",
    meta: "text-blue-700 dark:text-blue-300",
    dot: "bg-blue-600",
  },
  {
    card: "border-emerald-200/80 bg-emerald-50/90 hover:bg-emerald-100/80 dark:border-emerald-900/70 dark:bg-emerald-950/45 dark:hover:bg-emerald-950/70",
    accent: "bg-emerald-600",
    title: "text-emerald-950 dark:text-emerald-50",
    meta: "text-emerald-700 dark:text-emerald-300",
    dot: "bg-emerald-600",
  },
  {
    card: "border-violet-200/80 bg-violet-50/90 hover:bg-violet-100/80 dark:border-violet-900/70 dark:bg-violet-950/45 dark:hover:bg-violet-950/70",
    accent: "bg-violet-600",
    title: "text-violet-950 dark:text-violet-50",
    meta: "text-violet-700 dark:text-violet-300",
    dot: "bg-violet-600",
  },
  {
    card: "border-amber-200/80 bg-amber-50/90 hover:bg-amber-100/80 dark:border-amber-900/70 dark:bg-amber-950/45 dark:hover:bg-amber-950/70",
    accent: "bg-amber-600",
    title: "text-amber-950 dark:text-amber-50",
    meta: "text-amber-700 dark:text-amber-300",
    dot: "bg-amber-600",
  },
  {
    card: "border-teal-200/80 bg-teal-50/90 hover:bg-teal-100/80 dark:border-teal-900/70 dark:bg-teal-950/45 dark:hover:bg-teal-950/70",
    accent: "bg-teal-600",
    title: "text-teal-950 dark:text-teal-50",
    meta: "text-teal-700 dark:text-teal-300",
    dot: "bg-teal-600",
  },
  {
    card: "border-rose-200/80 bg-rose-50/90 hover:bg-rose-100/80 dark:border-rose-900/70 dark:bg-rose-950/45 dark:hover:bg-rose-950/70",
    accent: "bg-rose-600",
    title: "text-rose-950 dark:text-rose-50",
    meta: "text-rose-700 dark:text-rose-300",
    dot: "bg-rose-600",
  },
] as const;

function hash(value: string): number {
  let result = 0;
  for (let index = 0; index < value.length; index++) {
    result = (result * 31 + value.charCodeAt(index)) % 997;
  }
  return result;
}

/** Stable color tokens per class, shared by the week grid and agenda. */
export function classColorTokens(className: string): ClassColorTokens {
  return PALETTE[hash(className) % PALETTE.length];
}

/** Stable solid marker color per class, shared by the week grid and agenda. */
export function classColor(className: string): string {
  return classColorTokens(className).dot;
}
