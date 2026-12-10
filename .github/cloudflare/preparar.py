import hashlib
import json
import shutil
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path


BASES = (
    "https://polinizando.com",
    "https://360f4f33.apicurandeiras-polinizando.pages.dev",
)
RAIZ = Path("site-cloudflare")
PASTA = Path(__file__).parent


def baixar_verificado(nome, esperado):
    rota = nome.removesuffix("index.html") if nome == "index.html" or nome.endswith("/index.html") else nome
    rota = urllib.parse.quote(rota, safe="/")
    erros = []
    for base in BASES:
        pedido = urllib.request.Request(f"{base}/{rota}", headers={"User-Agent": "Colmeia-Deploy/1.0"})
        try:
            with urllib.request.urlopen(pedido, timeout=25) as resposta:
                dados = resposta.read()
        except OSError as erro:
            erros.append(f"{base}: {erro}")
            continue
        if hashlib.sha256(dados).hexdigest() == esperado:
            return dados
        erros.append(f"{base}: conteúdo diferente da base aprovada")
    raise ValueError(f"Não foi possível verificar {nome}: {' | '.join(erros)}")


def recuperar(entrada):
    nome, esperado = entrada
    atualizacao = PASTA / "atualizacoes" / nome
    if atualizacao.is_file():
        dados = atualizacao.read_bytes()
    elif nome in {"_headers", "_redirects"}:
        dados = (PASTA / nome).read_bytes()
    elif nome == "apicurandeiras/painel.html":
        # O redirect desse endereço impede recuperar o HTML original via HTTP.
        dados = (PASTA / "painel-legado.html").read_bytes()
    else:
        dados = baixar_verificado(nome, esperado)
    if hashlib.sha256(dados).hexdigest() != esperado:
        raise ValueError(f"Conteúdo diferente da base aprovada: {nome}")
    destino = RAIZ / nome
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_bytes(dados)


def main():
    manifesto = json.loads((PASTA / "manifesto.json").read_text(encoding="utf-8"))
    RAIZ.mkdir(exist_ok=False)
    with ThreadPoolExecutor(max_workers=12) as executor:
        list(executor.map(recuperar, manifesto.items()))
    shutil.copytree("dist", RAIZ / "colmeia")


if __name__ == "__main__":
    main()
