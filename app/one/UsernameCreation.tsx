'use client';

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  buildUsername,
  formatUsernameSuffix,
  sanitizeUsernameSuffix,
  USERNAME_PREFIX,
  USERNAME_SUFFIX_MAX_LENGTH,
  type UsernamePrompt,
} from './username';

type Props = {
  prompt: UsernamePrompt;
  onConfirm: (username: string) => void;
  exiting?: boolean;
  certificate?: boolean;
  initialUsername?: string | null;
  onCancel?: () => void;
};

export default function UsernameCreation({ prompt, onConfirm, exiting = false, certificate = false, initialUsername = null, onCancel }: Props) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [suffix, setSuffix] = useState(() => initialUsername?.startsWith(USERNAME_PREFIX) ? initialUsername.slice(USERNAME_PREFIX.length) : '');

  useEffect(() => {
    if (exiting) return;
    inputRef.current?.focus({ preventScroll: true });
  }, [exiting]);

  const formattedSuffix = formatUsernameSuffix(suffix);
  const fullUsername = buildUsername(suffix);
  const canContinue = fullUsername.length > 0 && !exiting;

  const handleChange = (rawValue: string) => {
    if (exiting) return;
    setSuffix(sanitizeUsernameSuffix(rawValue));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canContinue) return;
    onConfirm(fullUsername);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    // Keep typing isolated from global scene shortcuts while preserving Enter submission.
    event.stopPropagation();
  };

  const focusInput = () => {
    if (!exiting) inputRef.current?.focus({ preventScroll: true });
  };

  return (
    <section
      className="mission mission--cinematic mission--username"
      aria-label={certificate ? "Name your BBL certificate" : "Create your alias"}
    >
      <form
        className="username-creation-stage"
        data-exiting={exiting ? 'true' : undefined}
        onSubmit={handleSubmit}
        onKeyDown={handleKeyDown}
        noValidate
      >
        <h1 id={certificate ? "fund-question" : undefined} className="username-creation-heading">{certificate ? "Name your BBL certificate." : "Every Babe needs an alias."}</h1>

        <label className="username-creation-prompt" htmlFor={inputId}>
          {prompt}
        </label>

        <div className="username-creation-field" onClick={focusInput}>
          <span className="username-creation-prefix" aria-hidden="true">
            {USERNAME_PREFIX}
          </span>
          <input
            ref={inputRef}
            id={inputId}
            name="usernameSuffix"
            type="text"
            inputMode="text"
            autoFocus
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="words"
            spellCheck={false}
            maxLength={USERNAME_SUFFIX_MAX_LENGTH}
            value={formattedSuffix}
            onChange={event => handleChange(event.target.value)}
            disabled={exiting}
            aria-label={`${prompt} Enter your alias suffix after ${USERNAME_PREFIX}`}
            aria-required="true"
            className="username-creation-input"
          />
        </div>

        <span className="sr-only" aria-live="polite" data-username-live={fullUsername || USERNAME_PREFIX}>
          {fullUsername || USERNAME_PREFIX}
        </span>

        <button
          type="submit"
          className="intro-decision-option username-creation-continue"
          disabled={!canContinue}
          data-selected={canContinue ? 'true' : 'false'}
        >
          <svg
            className="intro-decision-chevron"
            aria-hidden="true"
            viewBox="0 0 10 12"
            width="11"
            height="13"
          >
            <path d="M2 1.5L8.5 6L2 10.5V1.5Z" fill="currentColor" />
          </svg>
          <span className="intro-decision-option-label">{certificate ? "VIEW BBL CERTIFICATE" : "CONTINUE"}</span>
        </button>
        {onCancel && <button type="button" className="intro-decision-option" onClick={onCancel}>BACK TO RESULTS</button>}
      </form>
    </section>
  );
}
