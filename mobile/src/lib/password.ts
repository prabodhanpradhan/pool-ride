/** Same rules as the server and the web sign-up form. */
export const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: (value: string) => value.length >= 8 },
  { label: 'A letter', test: (value: string) => /[A-Za-z]/.test(value) },
  { label: 'A number', test: (value: string) => /\d/.test(value) },
];

export function isStrongPassword(value: string): boolean {
  return value.length <= 128 && PASSWORD_RULES.every((rule) => rule.test(value));
}
