import data from "@/content/lost-in-generation.json";
import { publications, site } from "@/lib/data";
import { Container } from "../ui/Container";
import { SectionHeading } from "../ui/SectionHeading";
import { GenerationExplorer } from "./GenerationExplorer";

/* The newest paper as something to try: the visitor follows 200 photographs
 * from the eye to the EEG to a generated picture. */
export function LostInGeneration() {
  const copy = site.home.explorer;
  const paper = publications.find((p) => p.id === copy.paperId);

  return (
    <section id="lost-in-generation" className="scroll-mt-16 border-t border-border bg-background-elevated py-24 sm:py-32">
      <Container>
        <SectionHeading eyebrow={copy.eyebrow} title={copy.title} description={copy.description} className="max-w-3xl" />
        <GenerationExplorer copy={copy} objects={data.objects} hits={data.hits} />
        <div className="mt-12 border-t border-border pt-6 text-sm leading-relaxed text-foreground-muted">
          <p className="max-w-3xl">{copy.note}</p>
          {paper?.links?.length ? (
            <p className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
              {paper.links
                .filter((l) => !l.url.startsWith("/"))
                .map((l) => (
                  <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="font-medium text-accent-strong underline-offset-4 hover:underline">
                    {l.label}
                  </a>
                ))}
            </p>
          ) : null}
        </div>
      </Container>
    </section>
  );
}
