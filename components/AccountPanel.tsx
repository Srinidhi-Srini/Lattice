"use client";

import { CircleUserRound, Mail } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { fields, demoFields, type Field } from "@/lib/types";
import { useReader } from "./ReaderProvider";

function EmailForm() {
  const { client } = useReader();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || pending) return;
    setPending(true);
    setError("");
    try {
      if (sentTo) {
        const result = await client.auth.verifyOtp({ email: sentTo, token: code.trim(), type: "email" });
        if (result.error) throw result.error;
      } else {
        const address = email.trim();
        const result = await client.auth.signInWithOtp({ email: address });
        if (result.error) throw result.error;
        setSentTo(address);
      }
    } catch {
      setError(sentTo ? "That code could not be verified. Try again or request a new code." : "Couldn’t send a code. Check the address or try again in a minute.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Mail size={26} aria-hidden />
      <h1>{sentTo ? "Check your email" : "Sign in to Lattice"}</h1>
      <p>{sentTo ? `Enter the one-time code sent to ${sentTo}.` : "Use an email code to create an account or sign back in."}</p>
      <form className="reader-form" onSubmit={submit}>
        {sentTo ? <label key="code">Email code
          <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}"
            required value={code} onChange={(event) => setCode(event.target.value)} maxLength={10} />
        </label> : <label key="email">Email address
          <input name="email" type="email" autoComplete="email" required value={email}
            onChange={(event) => setEmail(event.target.value)} maxLength={254} />
        </label>}
        {error && <p role="alert">{error}</p>}
        <div className="reader-form-actions">
          <button type="submit" className="primary-button" disabled={pending}>
            {pending ? "Please wait…" : sentTo ? "Verify code" : "Send sign-in code"}
          </button>
          {sentTo && <button className="card-action" type="button" disabled={pending} onClick={() => {
            setSentTo("");
            setCode("");
            setError("");
          }}>Use another email or resend</button>}
        </div>
      </form>
    </>
  );
}

function ProfileForm({ next }: { next: string }) {
  const { active, client, profile, user, saveProfile, signOut, loadError } = useReader();
  const [name, setName] = useState(profile.name);
  const [interests, setInterests] = useState(profile.interests);
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);

  function toggle(field: Field) {
    setInterests((previous) => previous.includes(field)
      ? previous.filter((item) => item !== field)
      : [...previous, field]);
    setNotice("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    try {
      await saveProfile({ name, interests });
      setNotice("Preferences saved.");
    } catch {
      setNotice("Couldn’t save your preferences. Check your display name and try again.");
    } finally {
      setPending(false);
    }
  }

  async function logOut() {
    setPending(true);
    try {
      await signOut();
    } catch {
      setNotice("Couldn’t sign out. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <CircleUserRound size={28} aria-hidden />
      <h1>{active ? "Your account" : "Try a demo profile"}</h1>
      <p>{client
        ? "Your likes and interests are private. Signed-in readers can see your display name on comments."
        : "Demo likes, interests, and comments stay in this browser."}</p>
      {client && user?.email && <p className="account-email">{user.email}</p>}
      {loadError && <p role="alert">Couldn’t load your reader settings. Reload to try again.</p>}
      <form className="reader-form" onSubmit={submit}>
        <label>Display name
          <input name="name" autoComplete="nickname" required maxLength={40}
            value={name} onChange={(event) => { setName(event.target.value); setNotice(""); }} />
        </label>
        <fieldset className="reader-interests">
          <legend>Subjects for your feed</legend>
          <div className="category-bar">
            {(client ? fields : demoFields).map((field) => (
              <button key={field} type="button" aria-pressed={interests.includes(field)} onClick={() => toggle(field)}>
                {field === "MatSci" ? "Materials science" : field}
              </button>
            ))}
          </div>
        </fieldset>
        {notice && <p role="status">{notice}</p>}
        <div className="reader-form-actions">
          <button type="submit" className="primary-button" disabled={pending || loadError}>
            {pending ? "Please wait…" : active ? "Save preferences" : "Start demo profile"}
          </button>
          {active && <Link className="card-action" href={next}>{next === "/" ? "Back to feed" : "Continue reading"}</Link>}
          {active && <button type="button" className="card-action" disabled={pending} onClick={() => void logOut()}>Sign out</button>}
        </div>
      </form>
    </>
  );
}

export function AccountPanel({ next }: { next: string }) {
  const { active, client, loading, user } = useReader();

  return (
    <section className="account-panel">
      {loading ? <p role="status">Loading account…</p>
        : client && !active ? <EmailForm />
        : <ProfileForm key={user?.id ?? (active ? "demo-active" : "demo-start")} next={next} />}
    </section>
  );
}
