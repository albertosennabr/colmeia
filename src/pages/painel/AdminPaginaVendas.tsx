import { useEffect, useState, type FormEvent } from 'react'
import { camposPagina, type ConteudoPagina } from '../../lib/paginaVendas'
import { supabase } from '../../lib/supabase'

export function AdminPaginaVendas() {
  const [conteudo, setConteudo] = useState<ConteudoPagina>({})
  const [revisao, setRevisao] = useState<number | null>(null)
  const [sujo, setSujo] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [mensagem, setMensagem] = useState('Carregando rascunho…')

  useEffect(() => {
    void supabase.rpc('colmeia_pagina_editar').then(({ data, error }) => {
      if (error || !data) {
        setMensagem('Não foi possível carregar o rascunho.')
        return
      }
      setConteudo(data.conteudo)
      setRevisao(data.revisao)
      setMensagem('')
    })
  }, [])

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (revisao === null || ocupado) return
    const publicar = (evento.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'publicar'
    if (publicar && (sujo || !window.confirm('Publicar este rascunho na página de vendas?'))) return
    const textos = Object.fromEntries(Object.entries(conteudo).map(([campo, texto]) => [campo, texto.trim()]).filter(([, texto]) => texto))
    setOcupado(true)
    const { data, error } = await supabase.rpc('colmeia_pagina_salvar', { conteudo: textos, versao: revisao, publicar })
    setOcupado(false)
    if (error || typeof data !== 'number') {
      setMensagem('Não foi possível salvar. Confira a conexão ou reabra a aba se outra pessoa editou a página.')
      return
    }
    setRevisao(data)
    setConteudo(textos)
    setSujo(false)
    setMensagem(publicar ? 'Página de vendas publicada.' : 'Rascunho salvo.')
  }

  return <form className="cartao" onSubmit={salvar}>
    <h2>Página de vendas</h2>
    <p>Um campo vazio usa o texto padrão. Preço, datas e vagas são gerenciados na oferta e no ciclo.</p>
    {Object.entries(camposPagina).map(([campo, rotulo]) => {
      const chave = campo as keyof ConteudoPagina
      return <label key={chave} className="campo">{rotulo}
        <textarea className="entrada" rows={3} maxLength={1500} disabled={ocupado || revisao === null} value={conteudo[chave] ?? ''} onChange={e => {
          setConteudo(atual => ({ ...atual, [chave]: e.target.value }))
          setSujo(true)
          setMensagem('Alterações não salvas.')
        }} />
      </label>
    })}
    <div className="grade-2" style={{ position: 'sticky', bottom: 0, paddingBlock: 10, background: 'var(--branco)' }}>
      <button className="botao" disabled={ocupado || revisao === null || !sujo}>Salvar rascunho</button>
      <button className="botao botao-claro" value="publicar" disabled={ocupado || revisao === null || sujo}>Publicar página</button>
    </div>
    <p role="status">{mensagem}</p>
  </form>
}
