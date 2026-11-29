const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('pt-BR')
    .trim();

/** Busca local por nome, sem diferenciar maiúsculas nem acentos. */
export const matchesSearch = (name: string, search: string) =>
  normalize(name).includes(normalize(search));

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;
