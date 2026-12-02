# Cadastro de Máquinas · Triple R · PROativa · versão 3

## O que mudou da versão 2 para a 3

- **CNPJ único:** o cliente é identificado pelo CNPJ (ou CPF). O app confere os dígitos e não deixa cadastrar o mesmo número duas vezes; mostra o cliente que já existe. Se dois celulares sem internet cadastrarem a mesma empresa, a tela inicial avisa e permite juntar os cadastros.
- **Máquina sem análise:** o cadastro da máquina tem só os dados técnicos (TAG, medições, óleo, conexões, fotos e anexos).
- **Visita técnica:** na página do cliente, “Iniciar visita técnica” › escolher as máquinas › preencher cada uma (ISO, ppm de água, mcp de verniz, status, observações, fotos com legenda e anexos) › revisar › finalizar. A visita fica salva como rascunho no celular e pode ser continuada depois.
- **Relatórios em PDF:** visita de cada máquina, visita completa, histórico da máquina e relatório do cliente. As imagens começam na página 2, como “Imagem 1 – legenda”.
- **Análises da versão 2:** na primeira vez, a tela inicial oferece “Trazer análises”. Cada coleta antiga vira a análise da máquina; coletas do mesmo cliente na mesma data viram uma visita. O contaminante antigo vai para as observações.

### Listas e pastas no SharePoint

- Listas: `FM_Clientes` e `FM_Maquinas` (as mesmas da v2), `FM_Visitas` e `FM_Analises` (novas, criadas automaticamente no primeiro acesso). `FM_Coletas` da v2 só é lida na importação e não é alterada.
- Pastas: `Cliente/Máquina - TAG/Visitas/AAAA-MM-DD/` (fotos e relatório da visita da máquina), `Cliente/Visitas/AAAA-MM-DD/` (relatório da visita completa), `Cliente/Máquina - TAG/relatorio_TAG.pdf` (histórico) e `Cliente/relatorio_cliente_….pdf`.

---

## Referência da versão 2 (base desta versão)

# Cadastro de Máquinas · Versão de demonstração

Versão do app só para apresentar e treinar. É igual à versão oficial, com duas diferenças:

- **Não pede login Microsoft.** Abre direto, com o usuário "Usuário demonstração".
- **Não usa o SharePoint.** Tudo fica só no navegador de quem está usando. Nada do que for cadastrado aqui aparece na versão oficial, e vice-versa.

## O que já vem cadastrado

Dados fictícios para mostrar o app funcionando:

- **Metalúrgica Andrade** (Suzano/SP), com duas máquinas:
  - **Prensa hidráulica 01:** três coletas, de Normal até Crítico, para mostrar o gráfico da ISO e a linha do tempo.
  - **Injetora 03:** uma coleta Normal.
- **Usina Serra Verde** (Piracicaba/SP), ainda sem máquinas.

Dá para cadastrar clientes, máquinas e coletas, anexar fotos e gerar o relatório PDF normalmente. O botão **Sincronizar** simula o envio.

## Voltar aos dados de exemplo

Toque **duas vezes** nas iniciais no canto superior direito. Tudo o que foi feito na demonstração é apagado e os dados de exemplo voltam.

## Publicar

Suba o conteúdo desta pasta num repositório próprio do GitHub Pages, separado da versão oficial (por exemplo `cadastro-maquinas-demo`).

Não é preciso registrar nada no Microsoft Entra. Pode ser instalada no celular do mesmo jeito que a versão oficial.

Esta versão usa um banco e um cache próprios, então pode ficar instalada no mesmo celular que a versão oficial sem misturar os dados.
