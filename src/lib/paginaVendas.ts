export const camposPagina = {
  apresentacao: 'Apresentação do ciclo',
  sobre: 'O que é a Colmeia',
  rodas: 'Rodas ao vivo',
  polen: 'Grãos de Pólen',
  comunidade: 'Comunidade e biblioteca',
  formato: 'Reflexão e prática',
}

export type ConteudoPagina = Partial<Record<keyof typeof camposPagina, string>>
