const MAX_DIGITS = 11;

/** Mantém só os dígitos do telefone brasileiro (DDD + número), sem o DDI 55. */
export function phoneDigits(value: string) {
  let digits = value.replace(/\D/g, '');

  if (digits.length > MAX_DIGITS && digits.startsWith('55')) digits = digits.slice(2);

  return digits.slice(0, MAX_DIGITS);
}

/** Máscara progressiva: (11) 9999-0000 para fixo e (11) 99999-0000 para celular. */
export function maskPhone(value: string) {
  const digits = phoneDigits(value);

  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;

  const ddd = digits.slice(0, 2);
  const number = digits.slice(2);

  if (number.length <= 4) return `(${ddd}) ${number}`;

  const split = number.length === 9 ? 5 : 4;

  return `(${ddd}) ${number.slice(0, split)}-${number.slice(split)}`;
}
