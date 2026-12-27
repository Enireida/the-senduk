/** Values are message keys, never provider error text. Passwords and codes are never sent back. */
export type FormState = { values?: Record<string, string>; errors?: Record<string, string>; message?: string; success?: string };
