/** Fusos IANA usados no Brasil. A API aceita qualquer fuso válido; o painel oferece estes. */
export const BRAZILIAN_TIMEZONES = [
  { value: 'America/Noronha', label: 'Fernando de Noronha' },
  { value: 'America/Sao_Paulo', label: 'Brasília (SP, RJ, MG, Sul, GO, DF)' },
  { value: 'America/Bahia', label: 'Bahia' },
  { value: 'America/Fortaleza', label: 'Fortaleza (CE, RN, PB, PI, MA)' },
  { value: 'America/Recife', label: 'Recife (PE)' },
  { value: 'America/Maceio', label: 'Maceió (AL, SE)' },
  { value: 'America/Belem', label: 'Belém (PA leste, AP)' },
  { value: 'America/Araguaina', label: 'Araguaína (TO)' },
  { value: 'America/Santarem', label: 'Santarém (PA oeste)' },
  { value: 'America/Campo_Grande', label: 'Campo Grande (MS)' },
  { value: 'America/Cuiaba', label: 'Cuiabá (MT)' },
  { value: 'America/Manaus', label: 'Manaus (AM leste)' },
  { value: 'America/Porto_Velho', label: 'Porto Velho (RO)' },
  { value: 'America/Boa_Vista', label: 'Boa Vista (RR)' },
  { value: 'America/Rio_Branco', label: 'Rio Branco (AC)' },
  { value: 'America/Eirunepe', label: 'Eirunepé (AM oeste)' },
] as const;

/** Deslocamento atual do fuso, por exemplo "UTC−03:00". */
export function timezoneOffset(timeZone: string, at = new Date()) {
  try {
    const part = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
      .formatToParts(at)
      .find((item) => item.type === 'timeZoneName')?.value;

    return part === 'GMT' ? 'UTC' : (part?.replace('GMT', 'UTC').replace('-', '−') ?? '');
  } catch {
    return '';
  }
}

/** Opções do select, preservando um fuso já salvo que não esteja na lista. */
export function timezoneOptions(current: string) {
  const options: { value: string; label: string }[] = BRAZILIAN_TIMEZONES.map(
    ({ value, label }) => ({
      value,
      label: `${label} — ${timezoneOffset(value)}`,
    }),
  );

  if (current && !options.some((option) => option.value === current)) {
    options.unshift({ value: current, label: `${current} — ${timezoneOffset(current)}` });
  }

  return options;
}
