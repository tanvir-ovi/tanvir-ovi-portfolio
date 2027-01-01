import { stats } from "@/lib/data";
import { Container } from "../ui/Container";

export function ResearchSnapshot() {
  return (
    <section className="border-b border-border bg-background-elevated">
      <Container>
        <dl className="grid grid-cols-2 gap-x-8 gap-y-8 py-11 sm:grid-cols-4 sm:py-13">
          {stats.map((stat) => (
            <div key={stat.label} className="sm:border-l sm:border-border sm:pl-6 sm:first:border-l-0 sm:first:pl-0">
              <dt className="text-xs font-medium uppercase tracking-wider text-foreground-faint">{stat.label}</dt>
              <dd className="mt-2 font-display text-3xl font-normal tabular-nums text-foreground sm:text-4xl">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  );
}
