export const PASSWORD_REQUIREMENTS = {
  minLength: 12,
  requireUppercase: true,
  requireLowercase: true,
  requireNumber: true,
  requireSymbol: true,
};

// Símbolos permitidos
const SYMBOL_REGEX = /[!@#$%^&*()_+\-=\[\]{}|;:,.<>?\/~`'"]/;

export const validatePassword = (password) => {
  const errors = [];

  if (typeof password !== 'string') {
    return { valid: false, errors: ['La contraseña es obligatoria.'] };
  }

  if (password.length < PASSWORD_REQUIREMENTS.minLength) {
    errors.push(`La contraseña debe tener al menos ${PASSWORD_REQUIREMENTS.minLength} caracteres.`);
  }
  if (!/[A-Z]/.test(password)) {
    errors.push('Debe incluir al menos una letra mayúscula.');
  }
  if (!/[a-z]/.test(password)) {
    errors.push('Debe incluir al menos una letra minúscula.');
  }
  if (!/[0-9]/.test(password)) {
    errors.push('Debe incluir al menos un número.');
  }
  if (!SYMBOL_REGEX.test(password)) {
    errors.push('Debe incluir al menos un símbolo (ej: ! @ # $ % * - _ . , / + =).');
  }

  // Rechazar espacios
  if (/\s/.test(password)) {
    errors.push('No debe contener espacios.');
  }

  return { valid: errors.length === 0, errors };
};