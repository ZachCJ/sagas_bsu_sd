import type { SubmitEvent } from "react";
import { useEffect, useRef, useState } from "react";

import { CURRENT_TERMS_VERSION } from "../api/guestApi";
import { useGuestAuth } from "./GuestAuthContext";

interface GuestProfileStepProps {
  /**
   * Called after the contributor cancels and their unfinished profile is
   * removed. The page decides where they go next (back to the map, or closing
   * a pop-up).
   */
  onCancel: () => void;
}

/**
 * Creates a guest profile, for someone who doesn't have a finished one yet.
 *
 * A visitor without a profile gets one started automatically (an unfinished
 * profile, kept in this browser). They then give the name their contributions
 * are attributed under, optionally an institution, and accept the terms. Once
 * that's saved the guest is `authenticated` in `GuestAuthContext`, and the page
 * using this shows whatever comes next.
 *
 * Shown on `/records/new` and in the Add a Place pop-up on the map, so the
 * profile comes first wherever someone starts contributing. Renders nothing
 * for a guest whose profile is already finished.
 *
 * Unfinished profiles are removed by the API after 24 hours.
 *
 * @param props - `onCancel` is called after the contributor presses Cancel and
 *   their unfinished profile has been removed, so the page can decide where
 *   they go next (back to the map, or closing the pop-up).
 * @returns The step for where the profile is: a status while the session is
 *   checked or a profile is being started, an error with Try again if it could
 *   not start, or the profile form (display name, optional institution, terms).
 *   `null` once the profile is finished.
 */
export default function GuestProfileStep({ onCancel }: GuestProfileStepProps) {
  const {
    status,
    guest,
    error: authError,
    startOnboarding,
    completeOnboarding,
    abandonPendingAccount,
  } = useGuestAuth();

  // Only one profile is started, even when React runs the effect twice.
  const startingRef = useRef(false);
  const [initError, setInitError] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [institution, setInstitution] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (status !== "anonymous" || startingRef.current) return;
    startingRef.current = true;
    setInitError("");
    startOnboarding().catch((err: unknown) => {
      startingRef.current = false;
      setInitError(
        err instanceof Error
          ? err.message
          : "Could not start guest account creation.",
      );
    });
  }, [status, startOnboarding]);

  /**
   * Tries again to start a guest profile, after the first attempt failed.
   * Runs when the contributor presses Try again.
   *
   * Marks a start as in progress so the automatic start doesn't run at the
   * same time, and clears the old error. If it fails again, the flag is reset
   * and the new error is shown, so they can try once more.
   */
  async function handleRetryStart() {
    startingRef.current = true;
    setInitError("");
    try {
      await startOnboarding();
    } catch (err) {
      startingRef.current = false;
      setInitError(
        err instanceof Error
          ? err.message
          : "Could not start guest account creation.",
      );
    }
  }

  /**
   * Finishes the guest profile when the form is submitted.
   *
   * Checks that a display name was given and the terms were accepted, showing
   * a message if not. Then saves the name, the institution (when given) and
   * the accepted terms version. Once saved, the guest is `authenticated` and
   * this step disappears; if saving fails, the error is shown under the form.
   *
   * @param event - The form's submit event. Its default action, reloading the
   *   page, is cancelled so the app keeps its state.
   * @returns A promise that settles once the profile is saved or the error is
   *   shown.
   */
  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!displayName.trim()) {
      setFormError("Please enter a display name.");
      return;
    }
    if (!acceptedTerms) {
      setFormError(
        `Please accept the provisional terms (${CURRENT_TERMS_VERSION}) before continuing.`,
      );
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      await completeOnboarding({
        displayName: displayName.trim(),
        ...(institution.trim() ? { institution: institution.trim() } : {}),
        termsAcceptedVersion: CURRENT_TERMS_VERSION,
      });
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Could not finish creating your guest profile.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleCancel() {
    await abandonPendingAccount();
    // A later visit starts a fresh profile.
    startingRef.current = false;
    onCancel();
  }

  if (status === "authenticated") return null;

  return (
    <>
      {status === "checking" && (
        <p role="status">Checking your browser session…</p>
      )}

      {status === "anonymous" && !initError && (
        <p role="status">Starting a new guest profile…</p>
      )}

      {status === "anonymous" && initError && (
        <section className="guest-onboarding" aria-label="Account error">
          <p role="alert">Could not start guest profile: {initError}</p>
          <div className="guest-onboarding__actions">
            <button type="button" onClick={() => void handleRetryStart()}>
              Try again
            </button>
            <button type="button" onClick={onCancel}>
              Cancel
            </button>
          </div>
        </section>
      )}

      {authError && <p role="alert">{authError}</p>}

      {status === "pending" && guest && (
        <section
          className="guest-onboarding"
          aria-labelledby="guest-onboarding-heading"
        >
          <h2 id="guest-onboarding-heading">Create your guest profile</h2>
          <p>
            Before adding anything, tell us what name to attribute your
            contributions under. Your browser keeps your login token so you stay
            signed in automatically. Unfinished guest profiles are removed after
            24 hours.
          </p>
          <p className="guest-onboarding__meta">
            Profile ID: <code>{guest.id}</code>
          </p>

          <form onSubmit={handleSubmit}>
            <p>
              <label htmlFor="guest-display-name">Display name *</label>
              <br />
              <input
                id="guest-display-name"
                value={displayName}
                onChange={(event) => setDisplayName(event.currentTarget.value)}
                placeholder="e.g. Maite Echeverria"
              />
            </p>
            <p>
              <label htmlFor="guest-institution">
                Affiliation or institution (optional)
              </label>
              <br />
              <input
                id="guest-institution"
                value={institution}
                onChange={(event) => setInstitution(event.currentTarget.value)}
                placeholder="e.g. County Historical Society"
              />
            </p>
            <p>
              <label htmlFor="guest-terms">
                <input
                  id="guest-terms"
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(event) =>
                    setAcceptedTerms(event.currentTarget.checked)
                  }
                />{" "}
                I agree to the provisional contributor terms (
                <code>{CURRENT_TERMS_VERSION}</code>).
              </label>
            </p>
            <div className="guest-onboarding__actions">
              <button type="submit" disabled={saving}>
                {saving ? "Saving profile…" : "Finish profile & continue"}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleCancel()}
              >
                Cancel
              </button>
            </div>
            {formError && <p role="alert">{formError}</p>}
          </form>
        </section>
      )}
    </>
  );
}
