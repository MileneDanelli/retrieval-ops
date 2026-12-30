import { redirect } from "next/navigation";
import { BrandMark } from "@/components/app-shell";
import { setupIssue, signedIn } from "@/lib/session";
import { PasswordField } from "./password-field";
import styles from "./login.module.css";

export default async function Login({ searchParams }: PageProps<"/login">) {
  if (await signedIn()) redirect("/documents");
  const { error } = await searchParams;
  const issue = setupIssue();

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <div className={styles.cover}>
          <div className={styles.brand}><BrandMark />RetrievalOps</div>
          <svg className={styles.art} viewBox="0 0 360 254" aria-hidden="true">
            <defs>
              <pattern id="grid" width="16" height="16" patternUnits="userSpaceOnUse">
                <circle cx="8" cy="8" r="1" fill="#a3d8bd" opacity=".32" />
              </pattern>
            </defs>
            <rect width="360" height="254" fill="url(#grid)" />
            <g stroke="#86c8ac" strokeLinejoin="round" strokeWidth="1.4">
              {[70, 35, 0].map((offset) => (
                <g key={offset} transform={`translate(0 ${offset})`}>
                  <path d="M37 99 L192 23 Q198 20 205 23 L321 80 Q327 83 321 87 L166 163 Q160 166 153 163 L37 106 Q31 102 37 99Z"
                    fill={offset ? "#1b5545" : "#e4f4e8"} />
                  {offset === 0 && (
                    <g stroke="#548675" strokeWidth="5" strokeLinecap="round">
                      <path d="M81 100l49-24 M99 109l116-57 M135 127l116-57 M153 136l61-30" />
                      <path d="M117 118l88-43" stroke="#ef8958" strokeWidth="10" />
                    </g>
                  )}
                </g>
              ))}
            </g>
            <path d="M196 80h68l29-30" fill="none" stroke="#ffab76" strokeWidth="2" />
            <circle cx="196" cy="80" r="5" fill="#bc4820" stroke="white" strokeWidth="2" />
            <rect x="283" y="21" width="44" height="36" rx="9" fill="#ffb88c" />
            <text x="305" y="45" textAnchor="middle" fill="#173f32" fontFamily="monospace" fontSize="17" fontWeight="bold">[1]</text>
          </svg>
          <p>Search your documents.<br />Trace every answer.</p>
        </div>
        <section className={styles.panel}>
          <h1>{issue ? "Finish setup" : "Welcome back"}</h1>
          {issue ? (
            <p className={styles.alert} role="alert">{issue}</p>
          ) : (
            <>
              <p>Sign in to your document library.</p>
              <form method="post" action="/api/login">
                <label htmlFor="username">Username</label>
                <input id="username" name="username" autoComplete="username" required />
                <PasswordField />
                {error && (
                  <p className={styles.alert} role="alert">
                    {error === "limited" ? "Try again in one minute." : "Invalid username or password."}
                  </p>
                )}
                <button className={styles.submit} type="submit">Sign in</button>
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
