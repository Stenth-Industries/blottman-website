"use client";

// Replaces Next.js's blank "Application error" page. Shown when rendering fails at the
// top of the app, which is where a failed JavaScript chunk ends up (every page's content
// is in client components). Instead of a blank page the visitor gets the server-rendered
// page back (see lib/chunk-recovery.ts for how the copy is taken and when the one
// automatic reload happens), plus a reload button and the phone number.

import { useEffect, useState } from "react";
import { PHONE_DISPLAY, PHONE_TEL } from "@/lib/content";
import "./globals.css";

type Recovery = {
  state: { failed: string | null; reloading: boolean };
  fail: (what: string) => void;
  isChunkError: (err: unknown) => boolean;
  getSnapshot: () => Promise<string | null>;
  restoreHead: () => void;
  dedupeLd: () => void;
  fillFromSaved: () => void;
  reloadNow: () => void;
  subscribe: (fn: () => void) => void;
};

declare global {
  interface Window {
    __blRecovery?: Recovery;
  }
}

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  const [html, setHtml] = useState<string | null>(null);
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    // The inline script's plain banner was only a stand-in until this one could render.
    document.getElementById("bl-recovery-banner-plain")?.remove();
    const r = window.__blRecovery;
    if (!r) return;
    r.subscribe(() => setReloading(r.state.reloading));
    if (r.isChunkError(error)) r.fail(error.message);
    setReloading(r.state.reloading);
    r.getSnapshot().then((h) => {
      if (h) setHtml(h);
      r.restoreHead();
    });
  }, [error]);

  useEffect(() => {
    if (!html) return;
    window.__blRecovery?.dedupeLd();
    window.__blRecovery?.fillFromSaved();
  }, [html]);

  const reload = () => {
    if (window.__blRecovery) window.__blRecovery.reloadNow();
    else window.location.reload();
  };

  return (
    <html lang="en">
      <body className="font-sans bg-ink text-white">
        <div
          id="bl-recovery-banner"
          role="alert"
          className="sticky top-0 z-[9999] bg-gold px-4 py-2.5 text-center text-[15px] font-semibold text-ink"
        >
          {reloading ? (
            "Loading the page again…"
          ) : (
            <>
              Part of this page did not load.{" "}
              <button type="button" onClick={reload} className="underline">
                Reload the page
              </button>{" "}
              or call{" "}
              <a href={`tel:${PHONE_TEL}`} className="underline">
                {PHONE_DISPLAY}
              </a>
              .
            </>
          )}
        </div>
        {html ? (
          <div id="bl-recovery" dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <main id="bl-recovery-min" className="mx-auto max-w-xl px-6 py-24 text-center">
            <p className="text-2xl font-semibold">Blottman Legal Services</p>
            <p className="mt-4 text-white/70">Traffic ticket defence across Ontario.</p>
            <a href={`tel:${PHONE_TEL}`} className="mt-8 inline-block text-xl font-semibold text-gold">
              Call {PHONE_DISPLAY}
            </a>
          </main>
        )}
      </body>
    </html>
  );
}
