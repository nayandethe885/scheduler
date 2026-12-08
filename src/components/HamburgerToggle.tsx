/*
 * From Uiverse.io by JulanDeAlb - https://uiverse.io/JulanDeAlb/tall-swan-6
 * MIT License, Copyright (c) JulanDeAlb (JulanDeAlb)
 */
'use client';

import React from 'react';

interface HamburgerToggleProps {
  checked: boolean;
  onChange: () => void;
  ariaLabel?: string;
  title?: string;
  className?: string;
}

export default function HamburgerToggle({
  checked,
  onChange,
  ariaLabel = 'Toggle navigation menu',
  title,
  className = '',
}: HamburgerToggleProps) {
  return (
    <label
      className={`uiverse-hamburger ${className}`}
      title={title}
      aria-label={ariaLabel}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        aria-label={ariaLabel}
      />
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path
          className="uiverse-hamburger-line uiverse-hamburger-line-top-bottom"
          d="M27 10 13 10C10.8 10 9 8.2 9 6 9 3.5 10.8 2 13 2 15.2 2 17 3.8 17 6L17 26C17 28.2 18.8 30 21 30 23.2 30 25 28.2 25 26 25 23.8 23.2 22 21 22L7 22"
        />
        <path
          className="uiverse-hamburger-line"
          d="M7 16 27 16"
        />
      </svg>
    </label>
  );
}
