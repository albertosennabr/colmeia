import { supabase } from './supabase'

export type Oferta = { ciclo_id: number; titulo: string; tema: string; valor_centavos: number; inicio: string; fim: string; vagas: number | null }
export type Inscricao = { id: number; ciclo_id: number; ciclo: string; nome: string; email: string; estado: 'pendente' | 'confirmada'; valor_centavos: number; criado_em: string }

export const ofertaTeste: Oferta = {
  ciclo_id: 1, titulo: 'Da sombra à luz', tema: 'Autonomia afetiva e financeira', valor_centavos: 54800,
  inicio: '2027-03-04', fim: '2027-06-10', vagas: 30,
}

export function valorEmReais(centavos: number) {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export async function carregarOferta(): Promise<Oferta | null> {
  const { data, error } = await supabase.rpc('colmeia_oferta_publica').maybeSingle()
  if (error) throw error
  return data as Oferta | null
}

export async function inscrever(ciclo: number, nome: string, email: string) {
  const { error } = await supabase.rpc('colmeia_registrar_inscricao', { ciclo, nome, email })
  if (error) throw error
}

export async function listarInscricoes(): Promise<Inscricao[]> {
  const { data, error } = await supabase.rpc('colmeia_listar_inscricoes')
  if (error) throw error
  return data ?? []
}
