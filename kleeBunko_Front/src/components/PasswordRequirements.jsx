import { useMemo } from 'react';

const SYMBOL_REGEX = /[!@#$%^&*()_+\-=\[\]{}|;:,.<>?\/~`'"]/;

export const getPasswordChecks = (password = '') => ({
  length: password.length >= 12,
  uppercase: /[A-Z]/.test(password),
  lowercase: /[a-z]/.test(password),
  number: /[0-9]/.test(password),
  symbol: SYMBOL_REGEX.test(password),
  noSpaces: password.length > 0 && !/\s/.test(password),
});

export const isPasswordValid = (password = '') => {
  const c = getPasswordChecks(password);
  return Object.values(c).every(Boolean);
};

const Requirement = ({ met, label }) => (
  <li style={{
    display: 'flex', alignItems: 'center', gap: '8px',
    fontSize: '0.85rem',
    color: met ? '#10b981' : '#9aa3af',
    marginBottom: '4px',
    transition: 'color 0.2s',
  }}>
    <span style={{ fontSize: '1rem' }}>{met ? '✓' : '○'}</span>
    {label}
  </li>
);

const PasswordRequirements = ({ password }) => {
  const checks = useMemo(() => getPasswordChecks(password), [password]);

  return (
    <ul style={{ listStyle: 'none', padding: '10px 12px', margin: '8px 0 0', background: 'rgba(0,0,0,0.2)', borderRadius: '8px' }}>
      <Requirement met={checks.length} label="Mínimo 12 caracteres" />
      <Requirement met={checks.uppercase} label="Al menos 1 mayúscula (A-Z)" />
      <Requirement met={checks.lowercase} label="Al menos 1 minúscula (a-z)" />
      <Requirement met={checks.number} label="Al menos 1 número (0-9)" />
      <Requirement met={checks.symbol} label="Al menos 1 símbolo (! @ # $ % * - _ . , / + =)" />
      <Requirement met={checks.noSpaces} label="Sin espacios" />
    </ul>
  );
};

export default PasswordRequirements;