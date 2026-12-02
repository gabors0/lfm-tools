import { secondaryButton } from "@/app/_components/styles";
import { setupUrl } from "@/lib/site";

/** Stands in for anything this site's API key can't load without Last.fm Pro. */
export function NeedsPro({ what }: { what: string }) {
  return (
    <div className="flex gap-12">
      <span
        aria-hidden="true"
        className="w-px shrink-0 origin-bottom -skew-x-12 bg-border"
      />
      <div className="flex max-w-md flex-col items-start gap-4 py-2">
        <p className="text-balance text-foreground/80">
          {what} needs a Last.fm Pro API key, which this site doesn&apos;t have.
          It works in your own copy with your own key.
        </p>
        <a
          href={setupUrl}
          target="_blank"
          rel="noreferrer"
          className={secondaryButton}
        >
          run your own copy ↗
        </a>
      </div>
    </div>
  );
}

/** A whole tool page that needs Pro, with the tool's usual header. */
export function NeedsProPage({
  user,
  title,
  what,
}: {
  user: string;
  title: string;
  what: string;
}) {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-8">
        <p className="text-sm text-foreground/60">{user}</p>
        <h1 className="text-3xl font-light mt-2">{title}</h1>
      </header>
      <NeedsPro what={what} />
    </main>
  );
}
