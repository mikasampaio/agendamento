export const BRAZILIAN_STATES = [
  'AC',
  'AL',
  'AM',
  'AP',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MG',
  'MS',
  'MT',
  'PA',
  'PB',
  'PE',
  'PI',
  'PR',
  'RJ',
  'RN',
  'RO',
  'RR',
  'RS',
  'SC',
  'SE',
  'SP',
  'TO',
] as const;

export type BrazilianState = (typeof BRAZILIAN_STATES)[number];

export type PostalCodeAddress = {
  street: string;
  neighborhood: string;
  city: string;
  state: BrazilianState;
};

export function postalCodeDigits(value: string) {
  return value.replace(/\D/g, '').slice(0, 8);
}

/** Formata progressivamente no padrão 00000-000. */
export function formatPostalCode(value: string) {
  const digits = postalCodeDigits(value);

  return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
}

export function isBrazilianState(value: string): value is BrazilianState {
  return (BRAZILIAN_STATES as readonly string[]).includes(value);
}

export class PostalCodeNotFoundError extends Error {
  constructor() {
    super('CEP não encontrado. Preencha o endereço manualmente.');
  }
}

/**
 * Consulta o ViaCEP (serviço público e gratuito) diretamente do navegador.
 * O resultado só preenche o formulário: a API continua validando cada campo ao salvar.
 */
export async function lookupPostalCode(
  postalCode: string,
  signal?: AbortSignal,
): Promise<PostalCodeAddress> {
  const digits = postalCodeDigits(postalCode);

  if (digits.length !== 8) throw new PostalCodeNotFoundError();

  let response: Response;

  try {
    response = await fetch(`https://viacep.com.br/ws/${digits}/json/`, { signal });
  } catch (cause) {
    if (signal?.aborted) throw cause;

    throw new Error('Não foi possível consultar o CEP agora. Preencha o endereço manualmente.');
  }

  if (response.status === 400) throw new PostalCodeNotFoundError();

  if (!response.ok)
    throw new Error('Não foi possível consultar o CEP agora. Preencha o endereço manualmente.');

  const body = (await response.json()) as Partial<
    Record<'logradouro' | 'bairro' | 'localidade' | 'uf', string> & { erro: boolean | string }
  >;

  if (body.erro === true || body.erro === 'true' || !body.uf || !isBrazilianState(body.uf))
    throw new PostalCodeNotFoundError();

  return {
    street: body.logradouro?.trim() ?? '',
    neighborhood: body.bairro?.trim() ?? '',
    city: body.localidade?.trim() ?? '',
    state: body.uf,
  };
}
