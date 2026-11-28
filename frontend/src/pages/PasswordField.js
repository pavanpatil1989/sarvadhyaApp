import React, { useState } from "react";
import styles from "./LoginPage.module.css"; // adjust import as needed

export default function PasswordField({ password, setPassword }) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor="password">Password</label>
      <div className={styles.inputWrap}>
        <span className={styles.inputIcon}>🔑</span>
        <input
          id="password"
          className={styles.input}
          type={showPassword ? "text" : "password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter your password"
          required
          autoComplete="current-password"
        />
        <span
          className={styles.toggleIcon}
          onClick={() => setShowPassword(!showPassword)}
          style={{ cursor: "pointer", marginLeft: "8px" }}
        >
          {showPassword ? "🙈" : "👁️"}
        </span>
      </div>
    </div>
  );
}
