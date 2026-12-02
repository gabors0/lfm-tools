import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AlbumScrobbler } from "@/app/_components/album-scrobbler";
import { homeHref } from "@/app/_components/home-href";
import { ManualScrobbleForm } from "@/app/_components/manual-form";
import { RecentScrobbles } from "@/app/_components/recent-scrobbles";
import { NeedsPro } from "@/app/_components/needs-pro";
import { primaryButton, secondaryButton } from "@/app/_components/styles";
import { isProRequired } from "@/lib/lastfm";
import { getSession } from "@/lib/session";
import { proAnnouncementUrl, setupUrl } from "@/lib/site";

const authErrors: Record<string, string> = {
  config: "The Last.fm environment variables are missing or invalid.",
  invalid_callback: "Last.fm returned an invalid login token. Please try again.",
  missing_login_cookie:
    "The login cookie was missing. Use the same hostname as your Last.fm callback (for example, localhost rather than 127.0.0.1), then try again.",
  lastfm_4: "Last.fm rejected the login token. Please try again.",
  lastfm_10: "Last.fm rejected the API key. Check LASTFM_API_KEY.",
  lastfm_13: "Last.fm rejected the API signature. Check LASTFM_API_SECRET.",
  lastfm_14: "Last.fm says the login was not authorized. Please try again.",
  lastfm_15: "The Last.fm login token expired. Please try again.",
  lastfm_unknown: "Last.fm could not finish the login. Please try again.",
  server: "The server could not save the login. Check the terminal for details.",
};

type HomeSearchParams = {
  auth_error?: string;
  token?: string;
  // Scrobble form: "album" switches to album search.
  mode?: string;
  q?: string;
  // Pre-filled by "edit" on a recent scrobble, or the chosen album.
  artist?: string;
  track?: string;
  album?: string;
  albumArtist?: string;
  ts?: string;
  // Scrobble list: page number and "oldest" for oldest first.
  page?: string;
  sort?: string;
};

type HomeProps = {
  searchParams: Promise<HomeSearchParams>;
};

// Search params (pagination, pre-fills) all render the same page.
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home({ searchParams }: HomeProps) {
  const params = await searchParams;

  // Some existing Last.fm API accounts use the site root as their callback.
  // Forward that token into the dedicated handler so those accounts still work.
  if (params.token) {
    redirect(`/api/auth/lastfm/callback?token=${encodeURIComponent(params.token)}`);
  }

  const session = await getSession();
  const proRequired = await isProRequired();
  if (!session) {
    return proRequired ? (
      <LogInWithoutPro authError={params.auth_error} />
    ) : (
      <LogIn authError={params.auth_error} />
    );
  }

  const page = positiveInteger(params.page) ?? 1;
  const albumMode = params.mode === "album";
  const initial = {
    artist: params.artist ?? "",
    track: params.track ?? "",
    album: params.album ?? "",
    albumArtist: params.albumArtist ?? "",
    timestamp: positiveInteger(params.ts),
  };
  const order = params.sort === "oldest" ? "oldest" : "newest";
  // Kept in the scrobble form's links so the list below stays where it is.
  const listParams = {
    page: page > 1 ? String(page) : null,
    sort: order === "oldest" ? "oldest" : null,
  };

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-10 px-4 py-8 sm:gap-14 sm:px-6 sm:py-12">
      <section id="scrobble" aria-labelledby="scrobble-heading" className="scroll-mt-6">
        <header className="mb-6">
          <p className="text-sm text-foreground/60">{session.name}</p>
          <h1 id="scrobble-heading" className="text-3xl font-light mt-2">
            Scrobble
          </h1>
        </header>

        <nav
          aria-label="What to scrobble"
          className="mb-8 flex gap-6 border-b border-border"
        >
          <Tab href={homeHref(listParams)} active={!albumMode}>
            a track
          </Tab>
          <Tab href={homeHref({ mode: "album", ...listParams })} active={albumMode}>
            an album
          </Tab>
        </nav>

        {albumMode && proRequired ? (
          <NeedsPro what="Searching for albums" />
        ) : albumMode ? (
          <AlbumScrobbler
            query={params.q?.trim() ?? ""}
            artist={params.artist}
            album={params.album}
            keep={listParams}
          />
        ) : (
          <ManualScrobbleForm
            // Remount when an edit link pre-fills different values.
            key={JSON.stringify(initial)}
            user={session.name}
            initial={initial}
          />
        )}
      </section>

      {proRequired ? (
        <section id="recent" aria-labelledby="recent-heading" className="scroll-mt-6">
          <h2 id="recent-heading" className="mb-6 text-2xl font-light">
            Recent scrobbles
          </h2>
          <NeedsPro what="Your scrobble history" />
        </section>
      ) : (
        <RecentScrobbles user={session.name} page={page} order={order} />
      )}
    </main>
  );
}

function LogIn({ authError }: { authError?: string }) {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-10">
      {/* Mirrors the navbar: text hugs a skewed separator from both sides. */}
      <div className="flex flex-col items-center gap-8 md:flex-row md:items-stretch md:gap-10">
        <div className="flex max-w-sm flex-col justify-center gap-3 text-center md:items-end md:text-right">
          {/* The navbar already shows the name; this heading is for search
              engines and screen readers. */}
          <h1 className="sr-only">Last.fm Toolbox</h1>
          <p className="text-lg text-foreground/80">
            Random last.fm utilities <br /> I couldn&apos;t find elsewhere
          </p>
        </div>

        <span
          aria-hidden="true"
          className="h-px w-24 bg-border md:h-auto md:w-px md:-skew-x-12"
        />

        <div className="flex max-w-sm flex-col items-center justify-center gap-4 text-center md:items-start md:text-left">
          <a href="/api/auth/lastfm/login" className={primaryButton}>
            <Image
              src="/lastfm-brands-solid-full.svg"
              width={30}
              height={30}
              alt="last.fm logo"
              className="brightness-0 invert"
            />
            log in with last.fm
          </a>
          <LogInDetails authError={authError} />
        </div>
      </div>
    </main>
  );
}

/**
 * The login screen while this site's API key has no Pro: the same composition
 * with a third part, because running your own copy is the only way to use it all.
 */
function LogInWithoutPro({ authError }: { authError?: string }) {
  const column =
    "flex max-w-sm flex-col items-center justify-center gap-4 text-center text-balance lg:w-64 lg:items-start lg:text-left xl:w-68";
  const separator =
    "h-px w-24 shrink-0 bg-border lg:h-auto lg:w-px lg:-skew-x-12";

  return (
    <main className="flex flex-1 items-center justify-center px-6 py-10">
      <div className="flex flex-col items-center gap-8 lg:flex-row lg:items-stretch lg:gap-10 xl:gap-12">
        <div className="flex max-w-sm flex-col justify-center gap-4 text-center text-balance lg:w-64 lg:items-end lg:text-right xl:w-68">
          <h1 className="sr-only">Last.fm Toolbox</h1>
          <p className="text-lg text-foreground/80">
            Random last.fm utilities <br /> I couldn&apos;t find elsewhere
          </p>
          <p className="text-sm text-foreground/60">
            Last.fm{" "}
            <a
              href={proAnnouncementUrl}
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-2 transition-colors hover:text-lastfm-start"
            >
              made its API part of Pro
            </a>{" "}
            in December 2026. I don&apos;t pay for Pro, so this site can only
            scrobble.
          </p>
        </div>

        <span aria-hidden="true" className={separator} />

        <div className={column}>
          <h2 className="text-lg">Run your own copy</h2>
          <p className="text-sm text-foreground/60">
            With an API key from a Pro account, everything works: your history,
            loved tracks, duplicates and export.
          </p>
          <a
            href={setupUrl}
            target="_blank"
            rel="noreferrer"
            className={primaryButton}
          >
            set it up from github ↗
          </a>
        </div>

        <span aria-hidden="true" className={separator} />

        <div className={column}>
          <h2 className="text-lg">Scrobble here</h2>
          <p className="text-sm text-foreground/60">
            You can still log in and scrobble tracks one at a time.
          </p>
          <a
            href="/api/auth/lastfm/login"
            className={`flex items-center gap-2 ${secondaryButton}`}
          >
            {/* A mask rather than an image, so it takes the button's text color. */}
            <span
              aria-hidden="true"
              className="size-6 bg-current mask-[url(/lastfm-brands-solid-full.svg)] mask-contain"
            />
            log in with last.fm
          </a>
          <LogInDetails authError={authError} />
        </div>
      </div>
    </main>
  );
}

function LogInDetails({ authError }: { authError?: string }) {
  return (
    <>
      <p className="text-xs text-foreground/60">
        It&apos;s safe: you sign in on Last.fm&apos;s own website through its
        official API, and this app never sees your password. Your session is
        stored only in an encrypted cookie in your browser.
      </p>
      {authError && (
        <p role="alert" className="text-sm text-lastfm-start">
          {authErrors[authError] ?? authErrors.lastfm_unknown}
        </p>
      )}
    </>
  );
}

function Tab({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`-mb-px border-b-2 pb-2 transition-colors ${
        active
          ? "border-lastfm-start"
          : "border-transparent text-foreground/60 hover:text-lastfm-start"
      }`}
    >
      {children}
    </Link>
  );
}

function positiveInteger(value: string | undefined) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}
