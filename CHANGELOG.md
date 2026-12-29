# Changelog

## 1.2.0

- Os editores de NPC, casas, grupo e ligação gravam só os campos que você mudou. Antes, salvar uma janela aberta há algum tempo desfazia o que outra pessoa tinha alterado. A janela só fecha quando a gravação dá certo.
- O chart não se redesenha mais no meio de um arrasto ou de um clique.
- Clicar duas vezes em *Anotar* não cria mais duas anotações, e o texto que você começou a escrever durante a gravação não some.
- Dá para usar o chart pelo teclado: Tab passa pelos retratos, pelas casas e pelas ligações; Enter ou Espaço abre os detalhes.
- *Ver tudo* e *Tela cheia* têm ícones diferentes.
- Os avisos e as animações respeitam "reduzir movimento" do sistema.
- Ícones novos, brilhos retirados, textos pequenos maiores e com mais contraste, foco visível no teclado.

## 1.1.0

- **Reputação das casas.** O grupo tem uma reputação com cada casa, de −10 a +10, em sete níveis:
  Inimigos jurados, Hostis, Desconfiados, Neutros, Cordiais, Aliados e Honrados.
  - Os jogadores veem a reputação sob o nome de cada casa no chart, nos botões da legenda, no painel
    da casa (com o histórico) e no painel do grupo.
  - O mestre sobe e desce com − e + (Shift: 5 pontos). No painel da casa dá para escrever o motivo,
    que os jogadores também veem. Também dá para definir o valor no editor de casas.
  - Quando a reputação muda, os jogadores recebem um aviso, aparece a faixa *Reputação* no chart e
    a barra da casa acende. O aviso pode ser desligado em *Configurações*.
  - Cada casa pode esconder a reputação dos jogadores. *Independentes* começa escondida.
- **11 NPCs novos:** 4 nos Falcões Vermelhos, 4 nos Leões Azuis e 3 nos Cervos Dourados, com 11
  ligações novas (ocultas).
- **Enquadramento do retrato:** além da altura e do zoom, agora há o ajuste para os lados. Os NPCs
  novos já vêm com um enquadramento.
- **Posições automáticas:** cada anel recebe NPCs conforme o espaço que tem, e o meio dos anéis de
  fora fica livre para o nome da casa. O ícone da linha até o grupo fica logo depois do nome do NPC.
- Duas mudanças seguidas (cliques rápidos, anotações chegando juntas) não se perdem mais.
- **Quem já usava a 1.0.0:** ao abrir o mundo, o mestre grava o chart no formato novo. Os 11 NPCs
  novos entram como *Ocultos* e a reputação começa em 0. Os NPCs que não foram movidos à mão mudam de
  lugar, porque as posições automáticas foram refeitas.

## 1.0.0

- Primeira versão.
- Chart circular com o grupo no centro e as casas em fatias coloridas. Mover, zoom, ver tudo e
  centralizar.
- Três estados por NPC: Oculto, Desconhecido (sombra com ???, com a pista) e Conhecido (nome, retrato
  e linha até o grupo).
- Ligações com 10 tipos (ícone e cor), rótulo, seta e opção de ficar oculta. Valem entre o grupo e
  cada NPC e entre dois NPCs.
- Anotações do grupo em cada NPC e no centro. Os jogadores gravam pelo mestre (query do v13, com o
  socket como reserva).
- Painel de detalhes, busca, menu do botão direito, "ver como jogador", "mostrar a todos" e aviso e
  brilho quando alguém é revelado.
- Para o mestre:
  - criar NPCs e arrastar atores (vazio = novo NPC, centro = grupo, sobre um NPC = liga o ator);
  - transformar tokens selecionados em NPCs;
  - editar casas, o grupo e o título.
- Vêm prontos três casas (Falcões Vermelhos, Leões Azuis e Cervos Dourados), 18 NPCs e 12 ligações
  ocultas. Os retratos são lidos de `Data/chart-relacao-retratos/`.
