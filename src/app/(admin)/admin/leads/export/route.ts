/**
 * GET /admin/leads/export?q=…&consentement=… — the CSV download.
 *
 * ---------------------------------------------------------------------------
 * Why a route handler and not a server action
 * ---------------------------------------------------------------------------
 * A server action would have to hand a string back to client JavaScript, which
 * would build a Blob, an object URL and a synthetic click. On the owner's phone
 * that is three ways to fail for a file the browser can perfectly well download
 * on its own from a `Content-Disposition: attachment` response. A plain link is
 * also shareable, retryable and works with no JavaScript at all.
 *
 * ---------------------------------------------------------------------------
 * Why the gate here is not optional
 * ---------------------------------------------------------------------------
 * A route handler renders NO layout. The redirect in `(admin)/admin/layout.tsx`
 * never runs for this URL, so this file is the only thing standing between the
 * open internet and a CSV of every customer's name, phone number and commune.
 * `requireAdmin()` is the first statement, before the search params are even
 * read.
 *
 * It is caught and turned into a 403 rather than left to become a 500: an
 * unauthenticated request to an admin export is a refusal, not a server fault,
 * and the difference matters when reading a log. Nothing else in the body is
 * inside the try, so a real failure downstream still surfaces as a 500.
 */
import { requireAdmin } from "@/lib/admin/auth";
import { buildLeadsCsv, parseConsentFilter } from "@/lib/admin/leads";
import { CONSENT_PARAM, SEARCH_PARAM } from "@/components/admin/leads/query";

/** Reads the database and the session cookie: never prerendered, never cached. */
export const dynamic = "force-dynamic";

/** Same cap as the page: a 50 000-character `?q=` is not a search. */
const MAX_SEARCH_LENGTH = 80;

export async function GET(request: Request): Promise<Response> {
  try {
    await requireAdmin();
  } catch {
    // French, because the only human who can legitimately reach this URL reads
    // French. No detail: a refusal must not describe the lock.
    return new Response("Accès refusé.\n", {
      status: 403,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  const params = new URL(request.url).searchParams;
  // EXACTLY the parameters the page reads, parsed by the same functions, so the
  // file can never contain a different set from the one on screen.
  const search = (params.get(SEARCH_PARAM) ?? "").slice(0, MAX_SEARCH_LENGTH);
  const consent = parseConsentFilter(params.get(CONSENT_PARAM));

  const { filename, body } = await buildLeadsCsv({ search, consent });

  return new Response(body, {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      // The filename is ASCII by construction (clientes-YYYY-MM-DD.csv), so the
      // plain quoted form is enough — no RFC 5987 encoding needed.
      "content-disposition": `attachment; filename="${filename}"`,
      // Never cached, anywhere: it is personal data, and a stale copy of a
      // customer list is worse than no copy.
      "cache-control": "no-store, max-age=0",
    },
  });
}
