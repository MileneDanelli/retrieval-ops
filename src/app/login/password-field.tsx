"use client";

import { useState } from "react";
import styles from "./login.module.css";

export function PasswordField() {
  const [visible, setVisible] = useState(false);
  return (
    <>
      <label htmlFor="password">Password</label>
      <div className={styles.password}>
        <input id="password" name="password" type={visible ? "text" : "password"}
          autoComplete="current-password" required />
        <button type="button" aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => setVisible(!visible)}>
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
            <path d="M2 12Q12 -3 22 12Q12 27 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {visible && <path d="M3 3l18 18" />}
          </svg>
        </button>
      </div>
    </>
  );
}
