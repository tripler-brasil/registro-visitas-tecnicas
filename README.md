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


**Endereço do app:** https://tripler-brasil.github.io/registro-visitas-tecnicas/

## Para que serve

O Cadastro de Máquinas reúne num só lugar o histórico das coletas de óleo feitas nas máquinas dos nossos clientes.

Em campo, o técnico registra cada coleta pelo celular, com as medições, o status da máquina, fotos e documentos. Ao salvar, o app gera o relatório em PDF e guarda tudo no SharePoint da empresa, organizado por cliente e máquina.

Com isso:

- **Fim das fichas em papel e planilhas soltas:** cada máquina tem o histórico completo, com data, responsável e status de cada coleta.
- **Visão rápida da situação:** o status em cores (Normal, Atenção, Crítico) e o gráfico da ISO 4406 mostram como a máquina evolui ao longo do tempo.
- **Relatório pronto na hora:** o PDF é gerado no momento em que a coleta é salva.
- **Funciona sem internet:** dá para registrar a coleta em locais sem sinal e enviar depois.
- **Tudo no SharePoint:** dados ficam nas listas do SharePoint e as fotos, anexos e relatórios na pasta "Cadastro de Máquinas", acessíveis para toda a equipe.

## Quem pode usar

Qualquer pessoa com conta Microsoft da Triple R (`@trbrasil.onmicrosoft.com`). Todos os usuários veem todos os clientes.

## Instalar no celular

O app não está na Play Store nem na App Store. Ele é instalado direto pelo navegador:

- **Android:** abra o endereço do app no **Chrome** › toque no menu **⋮** › **Instalar app** (ou **Adicionar à tela inicial**).
- **iPhone:** abra o endereço no **Safari** › toque em **Compartilhar** › **Adicionar à Tela de Início**.

O ícone da Triple R aparece na tela do celular e o app abre em tela cheia, como qualquer outro aplicativo.

No computador, basta abrir o endereço no navegador.

## Primeiro acesso

1. Abra o app e toque em **Entrar com a conta Microsoft**.
2. Escolha a sua conta da Triple R. Se o celular ainda não tiver a conta, digite o e-mail e a senha de sempre.
3. Pronto: o app carrega os clientes já cadastrados.

Você continua conectado nas próximas vezes. Suas iniciais aparecem no canto superior direito. Para sair, toque nelas e toque de novo para confirmar.

## Como o app está organizado (versão 2)

```
Início (clientes)  ›  Cliente (máquinas dele)  ›  Máquina (comparativo, histórico e relatório)
```

São duas etapas de cadastro: **cliente** e **nova máquina**. O cadastro da máquina já traz a primeira análise de óleo (a coleta inicial). Depois, cada **nova coleta** registra só a análise de óleo, para comparar com a primeira.

### Início

- Data, saudação e a situação da sincronização, com o botão redondo para **sincronizar na hora**.
- **Busca** pelo nome, cidade, UF, CNPJ, contato ou telefone do cliente, e pelo nome, **TAG**, modelo ou fabricante das máquinas. Achando pela máquina, aparece o cliente com a máquina e a TAG destacadas.
- Clientes em ordem alfabética, com a quantidade de máquinas e um ponto colorido com o status de cada uma.
- Botão **＋ Novo cliente**.

### Cliente

- Só as máquinas desse cliente. Cada uma mostra a **TAG**, a data da última análise, o status, um mini gráfico e quanto a ISO mudou desde a coleta inicial (ex.: "ISO 16 → 19 ▲").
- Com mais de duas máquinas, aparece uma busca por máquina ou TAG.
- Botão **＋ Nova máquina**. O lápis no topo edita o cliente.

### Nova máquina (Ficha viva)

O cadastro é uma página dividida em partes. Cada parte pronta ganha um ✓ e mostra um resumo. O anel no topo mostra quanto foi preenchido e a linha embaixo avisa o que falta.

| Parte | O que tem |
| --- | --- |
| Máquina | **Obrigatório: nome e TAG.** Também modelo e fabricante. |
| Data e usuário | Data do cadastro (já vem com hoje) e o usuário conectado. |
| Medições | Temperatura (°C) e pressão (bar), digitadas ou com − e +. |
| Óleo e conexões | Tipo de óleo, volume, tensão e conexões de pressão e retorno. |
| Análise de óleo | ISO 4406 (o código do meio é o do comparativo), contaminantes e **status (obrigatório)**: Normal, Atenção ou Crítico. |
| Anexos e observações | **Anexar arquivo** oferece câmera, galeria ou arquivos. Fotos entram no relatório (até 10). |

Ao salvar, uma tela mostra as etapas: guardado no celular, **relatório da máquina** gerado e envio ao SharePoint.

### Máquina

- **Comparativo:** a coleta inicial ao lado da última, com o código do meio da ISO em destaque, a seta de subida ou descida e um aviso como "A contaminação subiu 3 códigos desde a coleta inicial". Com uma coleta só, aparece apenas a coleta inicial.
- **Ver relatório da máquina (PDF)** e o botão ↻ para gerar de novo.
- **Histórico de análise de óleo:** gráfico e lista de todas as análises. A primeira é marcada como "coleta inicial". Toque numa análise para corrigir ou excluir.
- **Dados da máquina:** abre e fecha, com modelo, fabricante, medições, óleo, conexões, tensão, observações, fotos e anexos.
- O lápis no topo edita a máquina (inclusive a análise da coleta inicial, fotos e anexos) ou exclui a máquina.

### Nova coleta

O botão verde **＋ Nova coleta** registra só a **análise de óleo**: data, ISO 4406, contaminantes e status. Os números da ISO já vêm da última análise para facilitar. Ao salvar, a análise entra no histórico, o comparativo se atualiza e o relatório da máquina é gerado de novo.

## Relatório da máquina (PDF)

Um relatório por máquina, refeito a cada nova coleta. Traz o nome da máquina com a **TAG** no título, o status da última análise, os dados da máquina, o comparativo da coleta inicial com a última, o histórico de todas as análises, observações, fotos e espaço para assinaturas.
## Usar sem internet

O app funciona mesmo sem sinal, como numa área industrial ou subsolo.

- Sem internet, a coleta, as fotos e o PDF ficam guardados no celular. A linha de sincronização avisa quantas alterações estão esperando envio.
- Quando o sinal voltar, toque no botão redondo de sincronizar para enviar tudo ao SharePoint.
- Com internet, o envio é automático logo após salvar.
- Os dados já baixados continuam no celular para consulta, mesmo offline.

**Atenção:** não desinstale o app nem limpe os dados do navegador antes de sincronizar, ou as coletas ainda não enviadas serão perdidas.

## Onde ficam os arquivos

Na pasta **Cadastro de Máquinas** do SharePoint (Documentos › ADMINISTRATIVO › Engenharia), uma pasta por máquina:

```
Cadastro de Máquinas/
  Nome do Cliente/
    Nome da Máquina - TAG/
      ph-02_2026-11-30_01.jpg
      relatorio_ph-02.pdf
      anexos/
        laudo.pdf
```

Os dados ficam nas listas `FM_Clientes`, `FM_Maquinas` (agora com TAG, medições, óleo e conexões) e `FM_Coletas` (as análises de óleo).
## Dúvidas frequentes

**O app pede login toda vez?**
Não. Você continua conectado até tocar em sair.

**Apareceu "Erro ao sincronizar". O que faço?**
Confira a internet e toque de novo no botão redondo de sincronizar. Nada é perdido: as alterações continuam guardadas no celular até o envio dar certo.

**Duas pessoas podem mexer na mesma máquina?**
Sim. Todos veem os mesmos clientes e máquinas, e cada coleta guarda quem a registrou.

**O app atualiza sozinho?**
Sim. Quando há uma versão nova, basta fechar e abrir o app com internet.

## Suporte

Dúvidas ou problemas: fale com o João Dantas.

Documentação técnica (para quem mantém o app): [TECNICO.md](TECNICO.md).
