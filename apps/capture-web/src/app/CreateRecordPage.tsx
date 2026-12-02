import type { SubmitEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";

import { CURRENT_TERMS_VERSION } from "../api/guestApi";
import { createRecord } from "../mock/recordStore";
import { useGuestAuth } from "./GuestAuthContext";

/**
 * Record creation page (`/records/new`).
 *
 * Non-logged-in visitors automatically begin guest profile creation when
 * starting a record, asking for their display name and optional details.
 * Unfinished profiles are auto-deleted after 24 hours.
 */
export default function CreateRecordPage() {
  const navigate = useNavigate();
  const {
    status,
    guest,
    error: authError,
    startOnboarding,
    completeOnboarding,
    abandonPendingAccount,
  } = useGuestAuth();

  // Onboarding state
  const startingRef = useRef(false);
  const [initError, setInitError] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [institution, setInstitution] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [onboardingSaving, setOnboardingSaving] = useState(false);
  const [onboardingError, setOnboardingError] = useState("");

  // Record creation state
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [recordError, setRecordError] = useState("");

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

  async function handleOnboardingSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!displayName.trim()) {
      setOnboardingError("Please enter a display name.");
      return;
    }
    if (!acceptedTerms) {
      setOnboardingError(
        `Please accept the provisional terms (${CURRENT_TERMS_VERSION}) before continuing.`,
      );
      return;
    }

    setOnboardingSaving(true);
    setOnboardingError("");
    try {
      await completeOnboarding({
        displayName: displayName.trim(),
        ...(institution.trim() ? { institution: institution.trim() } : {}),
        termsAcceptedVersion: CURRENT_TERMS_VERSION,
      });
    } catch (err) {
      setOnboardingError(
        err instanceof Error
          ? err.message
          : "Could not finish creating your guest profile.",
      );
    } finally {
      setOnboardingSaving(false);
    }
  }

  async function handleCancelOnboarding() {
    await abandonPendingAccount();
    void navigate("/");
  }

  function handleRecordSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setRecordError("Please give the record a name.");
      return;
    }
    try {
      const record = createRecord({
        name,
        address,
        ...(guest ? { contributorId: guest.id } : {}),
      });
      void navigate(`/records/${record.id}`);
    } catch (err) {
      setRecordError(
        err instanceof Error
          ? `Could not save the record: ${err.message}`
          : "Could not save the record.",
      );
    }
  }

  return (
    <main>
      <h1>Add a record</h1>

      {status === "checking" && (
        <p role="status">Checking your browser session…</p>
      )}

      {status === "anonymous" && !initError && (
        <p role="status">Starting a new guest profile…</p>
      )}

      {status === "anonymous" && initError && (
        <section className="guest-onboarding" aria-label="Account error">
          <p role="alert">Could not start guest profile: {initError}</p>
          <button type="button" onClick={() => void handleRetryStart()}>
            Try again
          </button>
        </section>
      )}

      {authError && status !== "authenticated" && (
        <p role="alert">{authError}</p>
      )}

      {status === "pending" && guest && (
        <section
          className="guest-onboarding"
          aria-labelledby="guest-onboarding-heading"
        >
          <h2 id="guest-onboarding-heading">Finish your guest profile</h2>
          <p>
            Before adding a record, tell us what name to attribute your
            contributions under. Your browser keeps your login token so you stay
            signed in automatically. Unfinished guest profiles are removed after
            24 hours.
          </p>

          <form onSubmit={handleOnboardingSubmit}>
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
              <button type="submit" disabled={onboardingSaving}>
                {onboardingSaving
                  ? "Saving profile…"
                  : "Finish profile & continue"}
              </button>
              <button
                type="button"
                disabled={onboardingSaving}
                onClick={() => void handleCancelOnboarding()}
              >
                Cancel
              </button>
            </div>
            {onboardingError && <p role="alert">{onboardingError}</p>}
          </form>
        </section>
      )}

      {status === "authenticated" && guest && (
        <>
          <p className="guest-banner">
            Contributing as <strong>{guest.displayName}</strong>
            {guest.institution ? ` (${guest.institution})` : ""}
          </p>
          <form onSubmit={handleRecordSubmit}>
            <p>
              <label htmlFor="record-name">Name</label>
              <br />
              <input
                id="record-name"
                value={name}
                onChange={(event) => setName(event.currentTarget.value)}
              />
            </p>
            <p>
              <label htmlFor="record-address">Address (optional)</label>
              <br />
              <input
                id="record-address"
                value={address}
                onChange={(event) => setAddress(event.currentTarget.value)}
              />
            </p>
            <button type="submit">Create record</button>
            {recordError && <p role="alert">{recordError}</p>}
          </form>
        </>
      )}

      <p>
        <Link to="/">Back to the map</Link>
      </p>
    </main>
  );
}
