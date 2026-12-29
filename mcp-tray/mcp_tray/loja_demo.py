"""Uma loja de mentira que responde como a API da Tray, com os mesmos caminhos, nomes e embrulhos.

Serve para experimentar sem loja (`mcp-tray --demo`) e para os testes. Produtos, pedidos e clientes são inventados.
"""
from __future__ import annotations

import random
from datetime import date, datetime, timedelta
from typing import Any

from starlette.applications import Starlette
from starlette.requests import Request
from starlette.responses import JSONResponse
from starlette.routing import Route

PRODUTOS = """Linha de costura branca 1500 m|4.90|2.10
Linha de costura preta 1500 m|4.90|2.10
Barbante cru nº 6 600 g|19.90|11.40
Barbante colorido nº 6 600 g|23.90|13.80
Zíper nylon 20 cm preto|2.50|0.80
Zíper nylon 50 cm branco|3.90|1.30
Fita de cetim 22 mm vermelha 10 m|7.90|3.20
Fita de cetim 38 mm dourada 10 m|12.90|5.60
Elástico 20 mm branco 25 m|18.90|9.70
Botão de camisa branco cartela com 12|3.50|1.10
Tesoura de costura 8 polegadas|39.90|21.00
Fita métrica 1,5 m|5.90|1.90
Agulha de mão sortida|4.50|1.40
Agulha de máquina nº 14 cartela com 10|9.90|4.30
Agulha de crochê 3,5 mm|7.90|2.80
Agulha de tricô nº 5 par|13.90|5.90
Lã cinza 100 g|14.90|7.80
Fio de malha preto 1 kg|29.90|17.20
Feltro liso 50 x 70 cm vermelho|3.90|1.60
Tricoline floral azul por metro|24.90|14.10
Viés de algodão branco 20 m|8.90|3.90
Renda de algodão 5 cm 10 m|21.90|11.30
Velcro 25 mm preto por metro|4.90|2.00
Alfinete de cabeça colorida caixa|6.90|2.40
Cola para tecido 100 g|11.90|5.50
Dedal de metal|3.20|0.90
Bobina plástica com 10|9.90|3.60
Óleo para máquina 100 ml|9.50|3.80
Bastidor de madeira 20 cm|13.90|6.20
Miçanga sortida 500 g|22.90|10.80""".split("\n")
NOMES = "Ana Souza|Beatriz Lima|Carlos Pereira|Dalva Nunes|Edson Rocha|Fátima Alves|Glória Martins|Helena Costa|Ivone Ramos|João Batista|Lourdes Freitas|Marcos Vieira|Neusa Barros|Osvaldo Dias|Paula Teixeira|Rita Moreira".split("|")
CIDADES = [("Vitória", "ES"), ("Vila Velha", "ES"), ("Serra", "ES"), ("Campinas", "SP"), ("Juiz de Fora", "MG"), ("Niterói", "RJ"), ("Curitiba", "PR"), ("Salvador", "BA")]
SITUACOES = {1: ("AGUARDANDO PAGAMENTO", "open"), 2: ("A ENVIAR", "open"), 3: ("ENVIADO", "open"), 4: ("FINALIZADO", "closed"), 5: ("CANCELADO", "canceled")}


class LojaDemo:
    """O estado da loja e as rotas. `chamadas` registra o que chegou, para os testes conferirem."""

    CHAVE, SEGREDO, CODIGO = "chave-demo", "segredo-demo", "codigo-demo"

    def __init__(self, semente: int = 7, hoje: date | None = None):
        r, self.hoje = random.Random(semente), hoje or date.today()
        self.chamadas: list[tuple[str, str]] = []
        self.falhas: list[int] = []  # próximos códigos de erro a devolver, para os testes
        self.valido, self.emitidos = "token-1", 1
        self.produtos: dict[int, dict[str, Any]] = {}
        for i, linha in enumerate(PRODUTOS):
            nome, preco, custo = linha.split("|")
            self.produtos[101 + i] = {"id": str(101 + i), "name": nome, "reference": f"REF{101 + i}", "price": preco, "cost_price": custo, "promotional_price": "0.00", "brand": "Marca de exemplo",
                                      "stock": str(r.choice([0, 1, 2, 3, 4, 8, 12, 20, 35, 60, 90, 140])), "available": "1" if r.random() < .93 else "0", "category_name": "Aviamentos"}
        self.clientes = {501 + i: {"id": str(501 + i), "name": n, "cpf": f"{r.randrange(10**10, 10**11)}", "email": f"{n.split()[0].lower()}@exemplo.com.br", "phone": f"27{r.randrange(10**8, 10**9)}",
                                   "city": c[0], "state": c[1], "address": "Rua de Exemplo", "number": str(r.randrange(10, 900)), "total_orders": str(r.randrange(1, 9))} for i, n in enumerate(NOMES) for c in [r.choice(CIDADES)]}
        self.pedidos: dict[int, dict[str, Any]] = {}
        for i in range(64):
            ha = max(0, 21 - i // 3)
            s = r.choices([1, 2, 3, 4, 5], [2, 3, 5, 0, 1] if ha < 7 else [0, 1, 1, 12, 1])[0]
            itens = [{"product_id": str(p), "name": self.produtos[p]["name"], "quantity": str(r.choice([1, 1, 2, 3])), "price": self.produtos[p]["price"]} for p in r.sample(list(self.produtos), r.choice([1, 1, 2, 3]))]
            parcial = sum(float(x["price"]) * int(x["quantity"]) for x in itens); frete = r.choice([0, 12.9, 18.5, 24.9])
            self.pedidos[2001 + i] = {"id": str(2001 + i), "status": SITUACOES[s][0], "date": (self.hoje - timedelta(days=ha)).isoformat(), "customer_id": str(r.choice(list(self.clientes))), "partial_total": f"{parcial:.2f}", "shipment_value": f"{frete:.2f}", "total": f"{parcial + frete:.2f}",
                                      "point_sale": r.choice(["LOJA VIRTUAL", "LOJA VIRTUAL", "MERCADO LIVRE", "SHOPEE"]), "payment_form": r.choice(["Pix", "Cartão de crédito", "Boleto"]), "shipment": r.choice(["PAC", "SEDEX", "Transportadora"]),
                                      "sending_code": f"BR{r.randrange(10**8, 10**9)}X" if s in (3, 4) else "", "store_note": "", "_itens": itens}
        self.app = Starlette(routes=[
            Route("/auth", self.auth, methods=["GET", "POST"]), Route("/products", self.lista_produtos), Route("/products/{id:int}", self.produto, methods=["GET", "PUT"]),
            Route("/orders", self.lista_pedidos), Route("/orders/statuses", self.situacoes), Route("/orders/{id:int}", self.pedido, methods=["GET", "PUT"]), Route("/orders/{id:int}/complete", self.pedido_completo)])

    def _tokens(self) -> dict[str, Any]:
        t = lambda h: (datetime.now() + timedelta(hours=h)).strftime("%Y-%m-%d %H:%M:%S")
        return {"code": 200, "message": "Created tokens", "access_token": self.valido, "refresh_token": f"renova-{self.emitidos}", "date_expiration_access_token": t(3), "date_expiration_refresh_token": t(720), "store_id": "1"}

    async def auth(self, q: Request) -> JSONResponse:
        self.chamadas.append((q.method, "/auth"))
        if q.method == "POST":
            f = await q.form()
            if (f.get("consumer_key"), f.get("consumer_secret"), f.get("code")) != (self.CHAVE, self.SEGREDO, self.CODIGO):
                return JSONResponse({"code": 401, "message": "Unauthorized"}, 401)
        elif q.query_params.get("refresh_token") != f"renova-{self.emitidos}":
            return JSONResponse({"code": 401, "message": "Unauthorized"}, 401)
        else:
            self.emitidos += 1; self.valido = f"token-{self.emitidos}"
        return JSONResponse(self._tokens(), 201 if q.method == "POST" else 200)

    def _barra(self, q: Request) -> JSONResponse | None:
        self.chamadas.append((q.method, q.url.path))
        if q.query_params.get("access_token") != self.valido:
            return JSONResponse({"code": 401, "name": "Unauthorized", "error_code": 1000}, 401)
        return JSONResponse({"code": c, "name": "Erro"}, c) if self.falhas and (c := self.falhas.pop(0)) else None

    def _pagina(self, q: Request, itens: list[dict[str, Any]], plural: str, singular: str) -> JSONResponse:
        if ordem := q.query_params.get("sort"):
            campo, _, sentido = ordem.rpartition("_")
            itens = sorted(itens, key=lambda x: float(x[campo]) if str(x.get(campo, "")).replace(".", "").isdigit() else str(x.get(campo, "")), reverse=sentido == "desc")
        n, p = min(50, int(q.query_params.get("limit", 30))), int(q.query_params.get("page", 1)); a = (p - 1) * n
        return JSONResponse({"paging": {"total": len(itens), "page": p, "offset": a, "limit": n, "maxLimit": 50}, "sort": [], "availableFilters": [], "appliedFilters": [], plural: [{singular: {k: v for k, v in x.items() if k[0] != "_"}} for x in itens[a:a + n]]})

    async def lista_produtos(self, q: Request) -> JSONResponse:
        if e := self._barra(q): return e
        nome, ref, venda = (q.query_params.get(k, "") for k in ("name", "reference", "available"))
        return self._pagina(q, [p for p in self.produtos.values() if all(w in p["name"].lower() for w in nome.lower().split()) and ref in p["reference"] and (not venda or p["available"] == venda)], "Products", "Product")

    async def produto(self, q: Request) -> JSONResponse:
        if e := self._barra(q): return e
        p = self.produtos.get(q.path_params["id"])
        if not p: return JSONResponse({"code": 404, "name": "Not Found"}, 404)
        if q.method == "GET": return JSONResponse({"Product": p})
        p.update({k: (f"{float(v):.2f}" if k == "price" else str(v)) for k, v in (await q.json())["Product"].items()})
        return JSONResponse({"message": "Saved", "id": p["id"], "code": 200})

    async def lista_pedidos(self, q: Request) -> JSONResponse:
        if e := self._barra(q): return e
        de, ate = (q.query_params.get("date", "0000,9999").split(",") + [""])[:2]
        return self._pagina(q, [p for p in self.pedidos.values() if q.query_params.get("status", "") in ("", p["status"]) and de <= p["date"] <= ate], "Orders", "Order")

    async def situacoes(self, q: Request) -> JSONResponse:
        if e := self._barra(q): return e
        return self._pagina(q, [{"id": str(i), "status": n, "type": t, "default": "1"} for i, (n, t) in SITUACOES.items()], "OrderStatuses", "OrderStatus")

    async def pedido(self, q: Request) -> JSONResponse:
        if e := self._barra(q): return e
        p = self.pedidos.get(q.path_params["id"])
        if not p: return JSONResponse({"code": 404, "name": "Not Found"}, 404)
        if q.method == "PUT":
            for k, v in (await q.json())["Order"].items():
                if k == "status_id": p["status"] = SITUACOES[int(v)][0]
                else: p[k] = str(v)
            return JSONResponse({"message": "Saved", "id": p["id"], "code": 200})
        return JSONResponse({"Order": {**{k: v for k, v in p.items() if k[0] != "_"}, "ProductsSold": [{"id": x["product_id"]} for x in p["_itens"]]}})

    async def pedido_completo(self, q: Request) -> JSONResponse:
        if e := self._barra(q): return e
        p = self.pedidos.get(q.path_params["id"])
        if not p: return JSONResponse({"code": 404, "name": "Not Found"}, 404)
        return JSONResponse({"Order": {**{k: v for k, v in p.items() if k[0] != "_"}, "Customer": self.clientes[int(p["customer_id"])], "ProductsSold": [{"ProductsSold": x} for x in p["_itens"]]}})
