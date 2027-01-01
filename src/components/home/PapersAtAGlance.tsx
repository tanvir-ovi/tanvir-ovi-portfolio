import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { publications, type PubStatus } from "@/lib/data";
import { StatusBadge } from "../ui/Badge";

const ORDER: PubStatus[] = ["Published", "Accepted", "Presented", "Under Review", "Submitted", "In Preparation"];

/** Every paper counted by where it stands. Counted from the list, never typed in. */
export function PapersAtAGlance() {
  const groups = ORDER.map((status) => [status, publications.filter((p) => p.status === status).length] as const).filter(([, n]) => n);

  return (
    <div className="mt-8 rounded-2xl border border-border bg-surface p-6">
      <p className="text-sm font-medium text-foreground">
        {publications.length} papers, first author on {publications.filter((p) => p.firstAuthor).length}
      </p>
      <ul className="mt-4 space-y-2.5">
        {groups.map(([status, n]) => (
          <li key={status} className="flex items-center justify-between gap-4">
            <StatusBadge status={status} />
            <span className="font-display text-xl tabular-nums text-foreground">{n}</span>
          </li>
        ))}
      </ul>
      <Link
        href="/research"
        className="group mt-5 inline-flex items-center gap-2 text-sm font-medium text-accent-strong underline-offset-4 hover:underline"
      >
        See all papers
        <ArrowRight size={14} aria-hidden="true" />
      </Link>
    </div>
  );
}
