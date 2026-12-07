import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";

import type { Contributor } from "@sagas/contracts";

import { useGuestAuth } from "./GuestAuthContext";

interface RequireGuestProps {
  /** Rendered only once there is a completed guest profile. */
  children: (guest: Contributor) => ReactNode;
}

/**
 * Keeps a page behind the guest profile. Contributing needs a guest id, so a
 * visitor without a completed profile is sent to `/records/new`, where the
 * profile is created and they choose how to add a record.
 *
 * The query string goes with them (`?siteId=…`), so after creating a profile
 * they are still adding a record to the same place.
 *
 * @param props - `children` is a function that receives the completed guest.
 * @returns A status while the browser session is checked, a redirect when
 * there is no completed guest, or the page itself.
 */
export default function RequireGuest({ children }: RequireGuestProps) {
  const { status, guest } = useGuestAuth();
  const { search } = useLocation();

  if (status === "checking") {
    return (
      <main>
        <p role="status">Checking your browser session…</p>
      </main>
    );
  }

  if (status !== "authenticated" || !guest) {
    // `type=audio` tells /records/new to come back here once the profile is done.
    const params = new URLSearchParams(search);
    params.set("type", "audio");
    return <Navigate to={`/records/new?${params.toString()}`} replace />;
  }

  return <>{children(guest)}</>;
}
