import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import styles from './Navbar.module.css';

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const username = sessionStorage.getItem('username') || 'User';
  const initials = username.slice(0, 2).toUpperCase();

  function handleLogout() {
    sessionStorage.clear();
    navigate('/login');
  }

  const links = [
    {
      path: '/',
      label: 'New Invoice',
      icon: (
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
          <rect x="2" y="1.5" width="12" height="13" rx="2" stroke="currentColor" strokeWidth="1.4"/>
          <path d="M8 5v6M5 8h6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
        </svg>
      ),
    },
    {
      path: '/history',
      label: 'History',
      icon: (
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.4"/>
          <path d="M8 5v3.5l2 1.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      ),
    },
  ];

  return (
    <nav className={styles.nav} role="navigation" aria-label="Main navigation">
      <div className={styles.brand}>
        <div className={styles.logoMark}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <rect x="1" y="1" width="14" height="14" rx="3" stroke="#c9a84c" strokeWidth="1.5"/>
            <path d="M1 5.5h14M5.5 5.5v9.5" stroke="#c9a84c" strokeWidth="1.2"/>
          </svg>
        </div>
        <div className={styles.brandText}>
          <span className={styles.title}>Sarvdnya Glass</span>
          <span className={styles.subtitle}>Billing System</span>
        </div>
      </div>

      <div className={styles.links}>
        {links.map(({ path, label, icon }) => (
          <button
            key={path}
            className={`${styles.link} ${location.pathname === path ? styles.active : ''}`}
            onClick={() => navigate(path)}
            aria-current={location.pathname === path ? 'page' : undefined}
          >
            {icon}
            <span className={styles.linkLabel}>{label}</span>
          </button>
        ))}
      </div>

      <div className={styles.right}>
        <div className={styles.userBadge}>
          <div className={styles.userAvatar}>{initials}</div>
          <span className={styles.userName}>{username}</span>
        </div>
        <button className={styles.logoutBtn} onClick={handleLogout} aria-label="Sign out">
          {/* Icon always visible */}
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M6 2H3a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
            <path d="M11 11l3-3-3-3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M14 8H6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
          </svg>
          {/* Text hidden on small screens */}
          <span className={styles.logoutLabel}>Sign Out</span>
        </button>
      </div>
    </nav>
  );
}
