import { notFound } from "next/navigation";

// Catch-all under [locale]: any unknown path renders the localized not-found.tsx.
export default function CatchAllPage() {
  notFound();
}
