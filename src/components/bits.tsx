import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  BadgeCheck,
  Bot,
  Briefcase,
  Heart,
  LineChart,
  Megaphone,
  Music,
  Palette,
  PenLine,
  Code,
  Clapperboard,
  Star,
} from "lucide-react";
import type { Category, Level } from "@/data/catalog";
import { money } from "@/data/catalog";
import { cn } from "@/lib/cn";

export { money };

const ICONS: Record<Category, typeof Palette> = {
  Design: Palette,
  Development: Code,
  Writing: PenLine,
  Video: Clapperboard,
  Marketing: Megaphone,
  Audio: Music,
  Business: LineChart,
  AI: Bot,
};

export function CategoryIcon({ category, className }: { category: Category; className?: string }) {
  const Icon = ICONS[category];
  return <Icon className={className} strokeWidth={1.75} aria-hidden />;
}

export function Container({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn("mx-auto w-full max-w-6xl px-4 md:px-6", className)}>{children}</div>;
}

export function Monogram({ name, className }: { name: string; className?: string }) {
  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  const tone = name.charCodeAt(0) % 3;
  const tones = ["bg-pine text-surface", "bg-ink text-paper", "bg-clay text-surface"];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-medium",
        tones[tone],
        className,
      )}
      aria-hidden
    >
      {initials}
    </span>
  );
}

export function Stars({ value }: { value: number }) {
  const full = Math.round(value);
  return (
    <span className="inline-flex items-center gap-0.5 text-clay" aria-label={`${value} out of 5`}>
      {Array.from({ length: 5 }, (_, index) => (
        <Star
          key={index}
          className={cn("size-3.5", index < full ? "fill-current" : "fill-transparent")}
          strokeWidth={1.75}
        />
      ))}
    </span>
  );
}

export function LevelMark({ level }: { level: Level }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-pine">
      <BadgeCheck className="size-3.5" strokeWidth={1.75} aria-hidden />
      {level}
    </span>
  );
}

export function Poster({
  title,
  category,
  seed,
  large = false,
}: {
  title: string;
  category: string;
  seed: number;
  large?: boolean;
}) {
  const layout = Math.abs(seed) % 4;
  const lead = title.split(" ").slice(0, large ? 8 : 4).join(" ");
  const titleClass = large
    ? "font-display text-4xl leading-none tracking-tight md:text-6xl"
    : "font-display text-2xl leading-none tracking-tight";

  if (layout === 1) {
    return (
      <div className="grid h-full min-h-40 grid-cols-5" aria-hidden>
        <div className="col-span-2 flex flex-col justify-between bg-pine p-4 text-surface">
          <span className="text-xs font-medium uppercase tracking-wider">{category}</span>
          <span className="font-display text-4xl italic leading-none">to do</span>
        </div>
        <div className="col-span-3 flex items-end bg-ink p-4">
          <p className={cn(titleClass, "line-clamp-4 text-paper")}>{lead}</p>
        </div>
      </div>
    );
  }

  if (layout === 2) {
    return (
      <div className="flex h-full min-h-40 flex-col justify-between bg-foam p-4" aria-hidden>
        <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-pine">
          <span>{category}</span>
          <span className="font-display text-base normal-case italic">Gig To Do</span>
        </div>
        <p className={cn(titleClass, "line-clamp-4 max-w-md text-ink")}>{lead}</p>
      </div>
    );
  }

  if (layout === 3) {
    return (
      <div className="flex h-full min-h-40 flex-col bg-surface" aria-hidden>
        <div className="flex items-center justify-between bg-clay px-4 py-3 text-xs font-medium uppercase tracking-wider text-surface">
          <span>{category}</span>
          <span className="size-2.5 rounded-full bg-paper" />
        </div>
        <div className="flex flex-1 items-end bg-sand p-4">
          <p className={cn(titleClass, "line-clamp-4 text-ink")}>{lead}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-40 flex-col justify-between bg-sand p-4" aria-hidden>
      <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-muted">
        <span>{category}</span>
        <span className="font-display text-base normal-case italic text-pine">gig</span>
      </div>
      <div>
        <p className={cn(titleClass, "line-clamp-4 text-ink")}>{lead}</p>
        <div className="mt-4 h-1.5 w-14 bg-clay" />
      </div>
    </div>
  );
}

export function hashId(id: string) {
  return [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
}

export function SaveButton({
  pressed,
  onClick,
  label,
}: {
  pressed: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={label}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClick();
      }}
      className="tap inline-flex size-11 items-center justify-center rounded-full border border-line bg-surface text-ink"
    >
      <Heart className={cn("size-4", pressed && "fill-clay text-clay")} strokeWidth={1.75} />
    </button>
  );
}

export function PageIntro({
  kicker,
  title,
  lede,
}: {
  kicker: string;
  title: string;
  lede: string;
}) {
  return (
    <header className="max-w-2xl">
      <p className="text-sm font-medium text-pine">{kicker}</p>
      <h1 className="mt-2 font-display text-4xl tracking-tight md:text-5xl">{title}</h1>
      <p className="mt-3 text-base text-muted md:text-lg">{lede}</p>
    </header>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}

export const fieldClass =
  "h-11 rounded-xl border border-line bg-surface px-3 text-sm font-normal text-ink outline-none";

export function EmptyState({
  title,
  body,
  to,
  action,
}: {
  title: string;
  body: string;
  to: "/gigs" | "/jobs" | "/talent" | "/new/gig" | "/new/job" | "/workspace";
  action: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-surface px-6 py-12 text-center">
      <Briefcase className="mx-auto size-6 text-pine" strokeWidth={1.75} aria-hidden />
      <h2 className="mt-3 font-display text-2xl">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">{body}</p>
      <Link
        to={to}
        className="tap mt-5 inline-flex h-11 items-center rounded-full bg-pine px-5 text-sm font-semibold text-surface"
      >
        {action}
      </Link>
    </div>
  );
}
