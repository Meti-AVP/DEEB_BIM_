import { notFound } from "next/navigation";

/** Catch-all → renders the localized not-found page inside the locale layout. */
export default function CatchAll() {
  notFound();
}
