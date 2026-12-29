import { redirect } from "next/navigation";
import { configured, signedIn } from "@/lib/session";

export default async function Login({ searchParams }: PageProps<"/login">) {
  if (await signedIn()) redirect("/documents");
  const { error } = await searchParams;
  return (
    <main className="login-page">
      <form className="question-card" method="post" action="/api/login">
        <span className="eyebrow">RetrievalOps</span>
        <h1>Sign in</h1>
        <div className="field-group">
          <label htmlFor="username">Username</label>
          <input id="username" name="username" autoComplete="username" required />
        </div>
        <div className="field-group">
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        {!configured() ? (
          <p role="alert">Set APP_USERNAME and APP_PASSWORD (at least 12 characters) in .env and restart the app.</p>
        ) : error ? (
          <p role="alert">{error === "limited" ? "Try again in one minute." : "Invalid username or password."}</p>
        ) : null}
        <button className="button button-primary" disabled={!configured()}>Sign in</button>
      </form>
    </main>
  );
}
