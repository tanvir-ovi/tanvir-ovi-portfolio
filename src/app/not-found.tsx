import type { Metadata } from "next";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { site } from "@/lib/data";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center px-6 py-20">
      {/* One burst of activity, then a flat line */}
      <svg viewBox="0 0 640 90" className="w-full text-accent" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
        <path d="M0 45h34l8-12 9 26 9-38 10 58 9-46 9 24 8-20 9 30 10-52 9 44 8-22 9 16 8-10h30l7-7 8 12 7-5h434" />
      </svg>
      <p className="eyebrow-mono mt-10">Error 404</p>
      <h1 className="mt-4 font-display text-4xl font-normal tracking-tight text-foreground sm:text-5xl">No signal at this address</h1>
      <p className="mt-4 max-w-xl text-base leading-relaxed text-foreground-muted">
        The page may have moved, or the link may have a typing mistake in it.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href="/" icon={<ArrowRight size={16} aria-hidden="true" />}>Go to the home page</ButtonLink>
        <ButtonLink href="/research" variant="secondary">See the papers</ButtonLink>
        <ButtonLink href={site.profile.cvPath} variant="secondary" external>Open the CV</ButtonLink>
      </div>
    </main>
  );
}
