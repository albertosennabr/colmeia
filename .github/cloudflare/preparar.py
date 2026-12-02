import hashlib
import json
import shutil
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path


BASE = "https://138af4d1.apicurandeiras-polinizando.pages.dev"
RAIZ = Path("site-cloudflare")
PASTA = Path(__file__).parent


def recuperar(entrada):
    nome, esperado = entrada
    if nome in {"_headers", "_redirects"}:
        dados = (PASTA / nome).read_bytes()
    elif nome == "apicurandeiras/painel.html":
        # O redirect desse endereço impede recuperar o HTML original via HTTP.
        dados = (PASTA / "painel-legado.html").read_bytes()
    else:
        rota = nome.removesuffix("index.html") if nome == "index.html" or nome.endswith("/index.html") else nome
        url = f"{BASE}/{urllib.parse.quote(rota, safe='/')}"
        with urllib.request.urlopen(url, timeout=25) as resposta:
            dados = resposta.read()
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
