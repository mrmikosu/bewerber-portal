/** Soft-Launch: Login offen, Registrierung geschlossen. */
export const AUTH_LOGIN_ENABLED = true;
export const AUTH_REGISTER_ENABLED = false;

/** @deprecated Prefer AUTH_LOGIN_ENABLED / AUTH_REGISTER_ENABLED */
export const AUTH_PUBLIC_ENABLED = AUTH_LOGIN_ENABLED;

export const AUTH_CLOSED_MESSAGE =
  "Anmeldung und Registrierung sind derzeit nicht möglich.";

export const AUTH_REGISTER_CLOSED_MESSAGE =
  "Registrierung ist derzeit nicht möglich.";
