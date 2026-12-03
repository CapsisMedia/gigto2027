import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { authClient } from "@/lib/auth/client";
import { RedirectToSignIn, useSocialProviders } from "@/lib/auth/gates";
import { signIn } from "@/lib/auth/client";
import { SOCIAL_LABELS } from "@/lib/auth/social";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { saveAccount } from "@/lib/account.functions";
import { useMarket } from "@/lib/market-store";
import { Container, fieldClass } from "@/components/bits";
import { cn } from "@/lib/cn";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Account — Gig To Do" }] }),
  component: LoginPage,
});

type Kind = "buyer" | "freelancer" | "both";
type Mode = "register" | "signin";

function LoginPage() {
  const { user, isPending } = useCurrentUserState();
  const navigate = useNavigate();
  const applyAccount = useMarket((s) => s.applyAccount);
  const [mode, setMode] = useState<Mode>("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [kind, setKind] = useState<Kind>("both");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const socialIds = useSocialProviders();

  if (isPending) {
    return (
      <Container className="py-16">
        <div className="mx-auto h-40 max-w-md animate-pulse rounded-2xl bg-sand" />
      </Container>
    );
  }
  if (user) return <RedirectToSignIn to="/account" />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Use at least 8 characters for the password.");
      return;
    }
    setPending(true);
    try {
      if (mode === "register") {
        if (name.trim().length < 2) {
          setError("Enter the name people should see.");
          setPending(false);
          return;
        }
        const signed = await authClient.signUp.email({
          email: email.trim(),
          password,
          name: name.trim(),
        });
        if (signed.error) {
          setError(signed.error.message ?? "Could not create that account.");
          setPending(false);
          return;
        }
        const profile = {
          displayName: name.trim(),
          buyer: kind === "buyer" || kind === "both",
          freelancer: kind === "freelancer" || kind === "both",
        };
        await saveAccount({ data: profile });
        applyAccount(profile);
        void navigate({ to: "/" });
        return;
      }
      const signed = await authClient.signIn.email({
        email: email.trim(),
        password,
      });
      if (signed.error) {
        setError(signed.error.message ?? "Email or password did not match.");
        setPending(false);
        return;
      }
      void navigate({ to: "/" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setPending(false);
    }
  }

  return (
    <Container className="py-10 md:py-16">
      <div className="mx-auto w-full max-w-md">
        <p className="text-sm font-medium text-pine">Account</p>
        <h1 className="mt-2 font-display text-4xl tracking-tight">
          {mode === "register" ? "Create your account" : "Welcome back"}
        </h1>
        <p className="mt-3 text-sm text-muted">
          Register as a buyer, a freelancer, or both. You can change this later.
        </p>
        <div className="mt-6 grid grid-cols-2 rounded-full bg-sand p-1" role="tablist">
          {(
            [
              ["register", "Register"],
              ["signin", "Sign in"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mode === id}
              onClick={() => {
                setMode(id);
                setError("");
              }}
              className={cn(
                "h-10 rounded-full text-sm font-medium",
                mode === id ? "bg-ink text-paper" : "text-muted",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <form onSubmit={(event) => void submit(event)} className="mt-6 flex flex-col gap-3">
          {mode === "register" ? (
            <label className="text-sm font-medium">
              Name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="name"
                className={cn(fieldClass, "mt-1.5 w-full")}
                placeholder="Jordan Hale"
              />
            </label>
          ) : null}
          <label className="text-sm font-medium">
            Email
            <input
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              className={cn(fieldClass, "mt-1.5 w-full")}
            />
          </label>
          <label className="text-sm font-medium">
            Password
            <input
              type="password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              className={cn(fieldClass, "mt-1.5 w-full")}
            />
          </label>
          {mode === "register" ? (
            <fieldset>
              <legend className="text-sm font-medium">I want to</legend>
              <div className="mt-2 grid gap-2">
                {(
                  [
                    ["buyer", "Buy", "Hire for gigs, post briefs, and run contests."],
                    ["freelancer", "Freelance", "Offer gigs and send proposals."],
                    ["both", "Both", "Hire and take work, and switch whenever you want."],
                  ] as const
                ).map(([id, title, body]) => (
                  <label
                    key={id}
                    className={cn(
                      "flex cursor-pointer gap-3 rounded-2xl border px-4 py-3",
                      kind === id ? "border-ink bg-foam" : "border-line bg-surface",
                    )}
                  >
                    <input
                      type="radio"
                      name="kind"
                      className="mt-1 accent-pine"
                      checked={kind === id}
                      onChange={() => setKind(id)}
                    />
                    <span>
                      <span className="block text-sm font-medium">{title}</span>
                      <span className="block text-sm text-muted">{body}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
          {error ? <p className="text-sm text-clay">{error}</p> : null}
          <button
            type="submit"
            disabled={pending}
            className="tap h-12 rounded-full bg-pine text-sm font-semibold text-surface disabled:opacity-60"
          >
            {pending ? "Working…" : mode === "register" ? "Create account" : "Sign in"}
          </button>
        </form>
        {socialIds.length > 0 ? (
          <>
            <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wider text-muted">
              <span className="h-px flex-1 bg-line" />
              or
              <span className="h-px flex-1 bg-line" />
            </div>
            <div className="flex flex-col gap-2">
              {socialIds.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => void signIn(id, { callbackURL: "/account" })}
                  className="tap h-12 rounded-full border border-line bg-surface text-sm font-medium"
                >
                  Continue with {SOCIAL_LABELS[id]}
                </button>
              ))}
            </div>
          </>
        ) : null}
        <p className="mt-4 text-center text-xs text-muted">
          {socialIds.length > 0 ? "Google and X ask you to pick buyer, freelancer, or both on the next step. " : null}
          <Link to="/" className="font-medium text-pine">
            Browse first
          </Link>
        </p>
      </div>
    </Container>
  );
}
