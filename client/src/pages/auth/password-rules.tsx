import { Icon } from '../../components/ui/Icon';

const RULES = [
  { label: 'At least 8 characters', test: (value: string) => value.length >= 8 },
  { label: 'A letter', test: (value: string) => /[A-Za-z]/.test(value) },
  { label: 'A number', test: (value: string) => /\d/.test(value) },
];

export function isStrongPassword(value: string): boolean {
  return value.length <= 128 && RULES.every((rule) => rule.test(value));
}

/** Live checklist matching the server's password rules. */
export function PasswordRules({ value }: { value: string }) {
  return (
    <ul className="password-rules" aria-label="Password requirements">
      {RULES.map((rule) => {
        const met = rule.test(value);
        return (
          <li key={rule.label} className={met ? 'is-met' : ''}>
            <Icon name={met ? 'checkCircle' : 'circle'} size={16} />
            {rule.label}
          </li>
        );
      })}
    </ul>
  );
}
