/**
 * Chart de Relação: what comes ready. Three houses (plus the neutral one) and 29 NPCs
 * (18 from 1.0.0 and 11 added in 1.1.0, listed in ADDED_IN_V2).
 * Portraits are looked for in <Data>/chart-relacao-retratos/<file> (.webp, .png, .jpg or .jpeg).
 * Until the file is there, the node shows the initials.
 */
import { NEUTRAL_ID, PORTRAIT_DIR } from "./constants.mjs";

export const DEFAULT_TITLE = "Rede de Relações";

export const DEFAULT_HOUSES = [
  {
    id: "falcoes",
    name: "Falcões Vermelhos",
    color: "#c8323c",
    emblem: "falcao",
    tagline: "Militaristas",
    desc: "Casa militarista. As legiões dos Falcões vivem da guerra: onde há paz, eles plantam a próxima crise para continuar em campo e vender proteção a todos os lados.",
    gmNote: "Referência: Outer Heaven (Metal Gear). Agenda: fomentar conflitos."
  },
  {
    id: "leoes",
    name: "Leões Azuis",
    color: "#2f6fd6",
    emblem: "leao",
    tagline: "Infraestrutura e Engenharia",
    desc: "Constroem estações, portos de dobra e cidades inteiras. São a casa mais respeitada pelas colônias, porque tudo o que funciona tem a marca do leão.",
    gmNote: "Referência: Umbrella (Resident Evil). Segredo: desenvolvimento questionável e antiético de armamento nos laboratórios das obras."
  },
  {
    id: "cervos",
    name: "Cervos Dourados",
    color: "#d4a531",
    emblem: "cervo",
    tagline: "Logística e Comunicação",
    desc: "Controlam as rotas de carga, as frotas mercantes e os retransmissores de comunicação. Entre os Cervos, trocar a carne por próteses é sinal de status.",
    gmNote: "Segredo: tráfico de ilícitos e materiais suspeitos pelas mesmas rotas. Autoaprimoramento com membros mecânicos."
  },
  {
    id: NEUTRAL_ID,
    name: "Independentes",
    color: "#7d8796",
    emblem: "estrela",
    tagline: "Sem casa",
    desc: "Quem não responde a nenhuma das casas.",
    gmNote: ""
  }
];

const img = file => `${PORTRAIT_DIR}/${file}.webp`;

/** NPCs added in 1.1.0. A chart saved by 1.0.0 gets them as Ocultos (see migrate in store.mjs). */
export const ADDED_IN_V2 = [
  "fv-varga", "fv-grell", "fv-morrow", "fv-drakov",
  "la-reyes", "la-brenner", "la-marlowe", "la-varela",
  "cd-venn", "cd-kael", "cd-adler"
];

/**
 * `ref` is a note for the GM only (where the portrait comes from).
 * Everyone starts Desconhecido: the players see the shadow and ???.
 */
export const DEFAULT_NPCS = [
  /* ---------------- Falcões Vermelhos ---------------- */
  {
    id: "fv-voss", house: "falcoes", img: img("falcoes-voss"),
    name: "Marechal Aurelian Voss", title: "O Olho de Ferro",
    desc: "Comandante supremo das legiões dos Falcões, veterano de três guerras de colonização. Usa o tapa-olho como insígnia e nunca perdeu um duelo. Diz que a paz é só o intervalo em que se recarregam as armas.",
    pista: "Um velho oficial de tapa-olho, com duas espadas na cintura.",
    gmNotes: "Retrato: King Bradley (Fullmetal Alchemist: Brotherhood)."
  },
  {
    id: "fv-lenz", house: "falcoes", img: img("falcoes-lenz"),
    name: "Major Ottokar Lenz", title: "O Entusiasta",
    desc: "Estrategista e propagandista da casa. Baixinho, de óculos redondos e sorriso largo, planeja crises que durem décadas e fala da guerra como quem fala de ópera.",
    pista: "Um homem de óculos e sorriso largo que aplaude explosões.",
    gmNotes: "Retrato: o Major (Hellsing Ultimate)."
  },
  {
    id: "fv-brandt", house: "falcoes", img: img("falcoes-brandt"),
    name: "Tenente-Coronel Ivka Brandt", title: "A Criança de Ferro",
    desc: "Jovem demais para o posto e eficiente demais para alguém se queixar. Comanda o batalhão de assalto que abre as guerras dos Falcões e trata cada vida como um número na planilha.",
    pista: "Uma oficial pequena, de olhos frios, à frente de um batalhão inteiro.",
    gmNotes: "Retrato: Tanya Degurechaff (Youjo Senki)."
  },
  {
    id: "fv-halvard", house: "falcoes", img: img("falcoes-halvard"),
    name: "Cavaleiro-Comandante Seraph Halvard", title: "A Balança",
    desc: "Braço direito do Marechal, de cabelo claro e farda branca impecável. Fala baixo e nunca levanta a voz. Diz que equilibra o mundo; na prática, escolhe quem vai perder a próxima guerra.",
    pista: "Um oficial de branco que fala como um juiz.",
    gmNotes: "Retrato: Jugram Haschwalth (Bleach)."
  },
  {
    id: "fv-kask", house: "falcoes", img: img("falcoes-kask"),
    name: "Comandante Gideon Kask", title: "O Velho Lobo",
    desc: "Lenda viva dos campos de batalha, de barba grisalha e tapa-olho. Fundou a primeira fortaleza-nação dos Falcões, um lugar onde o soldado nunca precisa voltar para casa.",
    pista: "Um veterano barbudo de tapa-olho, cercado de soldados devotos.",
    gmNotes: "Retrato: Big Boss (Metal Gear)."
  },
  {
    id: "fv-asch", house: "falcoes", img: img("falcoes-asch"),
    name: "Madame Corvina Asch", title: "A Tutora",
    desc: "Dirige a Casa dos Órfãos dos Falcões, onde crianças de colônias destruídas viram os pilotos mais leais da casa. Carinhosa com os seus, implacável com todo o resto.",
    pista: "Uma mulher de branco e preto, cercada de crianças uniformizadas.",
    gmNotes: "Retrato: Arlecchino (Genshin Impact)."
  },
  {
    id: "fv-varga", house: "falcoes", img: img("falcoes-varga"), imgX: 100, imgY: 3, imgZoom: 160,
    name: "Coronel Emeric Varga", title: "O Negociador de Tréguas",
    desc: "Cavalheiro grisalho, de casaco claro, luvas e bengala. É quem os Falcões mandam para negociar cessar-fogos, e todo mundo sai da mesa achando que ganhou. Sorri muito e não esquece nada.",
    pista: "Um velho de casaco claro e bengala que sempre aparece um dia antes de uma trégua.",
    gmNotes: "Retrato: arte enviada pelo mestre (homem grisalho de bengala-espada, com o rosto em close à direita).\nSegredo: a bengala esconde uma lâmina, e as tréguas que ele negocia caem sempre na hora certa. É ele quem planta os incidentes que reacendem as guerras."
  },
  {
    id: "fv-grell", house: "falcoes", img: img("falcoes-grell"), imgX: 50, imgY: 14, imgZoom: 220,
    name: "Comissário Anton Grell", title: "O Sem Rosto",
    desc: "Comissário político das legiões, de sobretudo negro, sabre e máscara de gás ligada por tubos ao peito. Fuzila desertores e comanda as unidades de guerra química. Ninguém lembra de ter visto o rosto dele.",
    pista: "Uma figura alta de máscara de gás e tubos, com um sabre de cabo dourado.",
    gmNotes: "Retrato: arte enviada pelo mestre (render 3D de oficial com máscara de gás e sobretudo).\nSegredo: o corpo dele só funciona com o suporte de vida da máscara. Foi uma das primeiras cobaias de Haldane, e os Leões ainda mandam as peças de reposição."
  },
  {
    id: "fv-morrow", house: "falcoes", img: img("falcoes-morrow"), imgX: 70, imgY: 2, imgZoom: 300,
    name: "Lorde Cassius Morrow", title: "O Mecenas da Guerra",
    desc: "Herdeiro de uma das famílias fundadoras dos Falcões, de cabelo prateado e capa de pele. Banca as campanhas, compra companhias de mercenários e coleciona os estandartes de quem a casa derrotou. Trata a guerra como esporte de salão.",
    pista: "Um nobre de cabelo prateado e capa de pele, com um chicote de montaria na mão.",
    gmNotes: "Retrato: arte enviada pelo mestre (nobre de cabelo prateado longo, capa com gola de pele e chicote).\nSegredo: deve uma fortuna aos Cervos. Paga em informações sobre as rotas de suprimento das próprias legiões."
  },
  {
    id: "fv-drakov", house: "falcoes", img: img("falcoes-drakov"), imgX: 48, imgY: 12, imgZoom: 260,
    name: "Comandante Vesna Drakov", title: "A Serpe",
    desc: "Comandante da ala de mechas. Perdeu um olho e o braço na primeira campanha de Brandt e voltou com uma prótese segmentada, chifres e cauda de bioenxerto. Os pilotos dizem que ela não dorme e que nunca recuou um passo.",
    pista: "Uma oficial de quepe com chifres, tapa-olho, braço de metal e uma cauda de lagarto.",
    gmNotes: "Retrato: arte enviada pelo mestre (oficial de quepe com chifres, tapa-olho, braço mecânico, espada e cauda).\nSegredo: o braço e os enxertos vieram dos Cervos, por fora da cadeia de comando. Brandt sabe e guarda isso como trunfo."
  },
  /* ---------------- Leões Azuis ---------------- */
  {
    id: "la-kreuz", house: "leoes", img: img("leoes-kreuz"),
    name: "Diretor Ansel Kreuz", title: "Segurança e Projetos Especiais",
    desc: "Sempre de óculos escuros, mesmo sob a luz das estações. Cuida da segurança das obras dos Leões e faz sumir quem pergunta demais. Dizem que ele mesmo foi uma das cobaias.",
    pista: "Um homem de óculos escuros que nunca tira as luvas.",
    gmNotes: "Retrato: Albert Wesker (Resident Evil)."
  },
  {
    id: "la-haldane", house: "leoes", img: img("leoes-haldane"),
    name: "Dr. Osric Haldane", title: "O Professor",
    desc: "Cientista curvado, de jaleco e riso nervoso. Comanda o programa de pilotos modificados dos Leões. Vê pilotos como amostras e pessoas como variáveis.",
    pista: "Um cientista de jaleco que anota tudo o que vocês fazem.",
    gmNotes: "Retrato: Professor Hojo (Final Fantasy VII)."
  },
  {
    id: "la-amari", house: "leoes", img: img("leoes-amari"),
    name: "Engenheira-Chefe Rieko Amari", title: "A Chave-Mestra",
    desc: "Engenheira-chefe dos estaleiros, de olheiras e cigarro apagado na boca. Constrói os frames que os Leões vendem como civis e sabe exatamente o que vai dentro deles.",
    pista: "Uma engenheira de jaleco com um cigarro apagado na boca.",
    gmNotes: "Retrato: Ritsuko Akagi (Neon Genesis Evangelion)."
  },
  {
    id: "la-mor", house: "leoes", img: img("leoes-mor"),
    name: "Arquiteto Caelan Mór", title: "O Arquiteto",
    desc: "Projetou metade das estações dos Leões. Calmo, gentil e convencido de que a humanidade precisa ser redesenhada. Seus projetos civis escondem salas que não aparecem em planta nenhuma.",
    pista: "Um homem de cabelo comprido e voz mansa diante de uma planta enorme.",
    gmNotes: "Retrato: Krelian (Xenogears)."
  },
  {
    id: "la-halloway", house: "leoes", img: img("leoes-halloway"),
    name: "Greta Halloway", title: "Chave de Torque",
    desc: "Mecânica dos canteiros de obra pesada. Conversa mais com as máquinas do que com gente e, quando ninguém está olhando, testa protótipos de arma em frames de construção.",
    pista: "Uma mecânica de macacão que conversa com um frame de construção.",
    gmNotes: "Retrato: Grace Howard (Zenless Zone Zero)."
  },
  {
    id: "la-ludovic", house: "leoes", img: img("leoes-ludovic"),
    name: "Sir Ludovic (unidade L-9)", title: "O Conselheiro de Engrenagens",
    desc: "Autômato de cartola e bengala, com educação perfeita. Abriga uma NHP antiga que os Leões juram manter sob controle e que já projeta coisas que nenhum humano entende.",
    pista: "Um autômato de cartola que se curva com educação perfeita.",
    gmNotes: "Retrato: Screwllum (Honkai: Star Rail)."
  },
  {
    id: "la-reyes", house: "leoes", img: img("leoes-reyes"), imgX: 59, imgY: 2, imgZoom: 240,
    name: "Tomás Reyes", title: "O Mestre de Obras",
    desc: "Mestre de obras das equipes de campo, de boné, óculos de proteção e cinto de ferramentas. Ergue docas e habitats em semanas e conhece cada operário pelo nome. Não gosta dos andares que a diretoria manda selar.",
    pista: "Um mestre de obras de boné e óculos de proteção, com uma chave inglesa no cinto.",
    gmNotes: "Retrato: arte enviada pelo mestre (operário de boné, óculos de proteção, luvas e cinto de ferramentas).\nGancho: é honesto. Viu operários entrarem num subsolo lacrado e não voltarem, e procura alguém de fora para contar. Bom aliado em potencial."
  },
  {
    id: "la-brenner", house: "leoes", img: img("leoes-brenner"), imgX: 5, imgY: 0, imgZoom: 260,
    name: "Dr. Elias Brenner", title: "A Ampola",
    desc: "Médico de campo dos canteiros, de jaleco com faixas verdes e uma pistola de seringas. Distribui ampolas de regeneração aos operários feridos, de graça e sorrindo. Ninguém pergunta por que os que tomam muitas voltam diferentes.",
    pista: "Um médico de jaleco com faixas verdes, óculos na testa e uma pistola de seringas.",
    gmNotes: "Retrato: fan art de Reverse: 1999 × Limbus Company (Medicine Pocket na versão K-Corp). Na folha de referência, use o busto do canto superior esquerdo.\nSegredo: as ampolas são o teste de campo do soro de Haldane, feito em quem não pode reclamar."
  },
  {
    id: "la-marlowe", house: "leoes", img: img("leoes-marlowe"), imgX: 53, imgY: 7, imgZoom: 280,
    name: "Lucien Marlowe", title: "O Porta-Voz",
    desc: "Porta-voz dos Leões nas colônias. Jovem, educado e impecável no casaco azul, apresenta cada obra nova como um presente e cada acidente como uma fatalidade. Sabe o nome de todo governador do setor.",
    pista: "Um rapaz elegante de casaco azul e broche de flor, que fala em nome dos Leões.",
    gmNotes: "Retrato: arte enviada pelo mestre (rapaz de cabelo escuro, casaco preto e azul, broche de flor).\nSegredo: é o herdeiro escolhido por Kreuz. Sabe dos laboratórios e é ele quem abafa cada vazamento."
  },
  {
    id: "la-varela", house: "leoes", img: img("leoes-varela"), imgX: 59, imgY: 0, imgZoom: 240,
    name: "Teo \"Faísca\" Varela", title: "O Piloto de Testes",
    desc: "Piloto de testes dos protótipos dos Leões. Ri de tudo, até das cicatrizes que cada teste deixa nos braços. Ex-soldado, ainda usa as plaquetas de uma unidade que não existe mais.",
    pista: "Um piloto de óculos na testa e plaquetas no pescoço, rindo dos próprios curativos.",
    gmNotes: "Retrato: arte enviada pelo mestre (rapaz de cabelo branco, óculos na testa, plaquetas e jaleco amarrado na cintura).\nSegredo: a unidade dele foi apagada num teste de arma dos Leões. Ele acha que foi fogo amigo dos Falcões."
  },
  /* ---------------- Cervos Dourados ---------------- */
  {
    id: "cd-valtari", house: "cervos", img: img("cervos-valtari"),
    name: "Nadia Valtari", title: "A Mercadora",
    desc: "Cabelo branco e sorriso de quem já fechou o negócio. Vende armas para os dois lados de qualquer guerra e chama isso de logística. Viaja sempre com uma escolta de ex-soldados.",
    pista: "Uma mulher de cabelo branco e terno claro, sempre sorrindo, sempre escoltada.",
    gmNotes: "Retrato: Koko Hekmatyar (Jormungand)."
  },
  {
    id: "cd-rocha", house: "cervos", img: img("cervos-rocha"),
    name: "Samuel \"Vento-Corte\" Rocha", title: "Lâmina de Aluguel",
    desc: "Ciborgue de braço mecânico e espada de alta frequência. Faz a segurança das cargas que não podem ser abertas. Luta pelo gosto do duelo e cobra caro por isso.",
    pista: "Um espadachim de braço mecânico que ri antes de sacar.",
    gmNotes: "Retrato: Jetstream Sam (Metal Gear Rising)."
  },
  {
    id: "cd-kid07", house: "cervos", img: img("cervos-kid07"),
    name: "KID-07 \"Gatilho\"", title: "O Robô Pistoleiro",
    desc: "Robô humanoide de casaco vermelho, fã de séries antigas de herói. Escolta cargas pelas rotas mais perigosas e trata cada tiroteio como um episódio.",
    pista: "Um robô de casaco vermelho girando duas pistolas.",
    gmNotes: "Retrato: Billy Kid (Zenless Zone Zero)."
  },
  {
    id: "cd-holt", house: "cervos", img: img("cervos-holt"),
    name: "Jebediah \"Cova Rasa\" Holt", title: "O Pistoleiro de Aço",
    desc: "Mais prótese do que homem: corpo de ciborgue, chapéu de aba larga e uma dívida pessoal com alguém dos Leões. Cobra as dívidas dos Cervos nas estações de fronteira.",
    pista: "Um ciborgue de chapéu, com esporas que tilintam no aço.",
    gmNotes: "Retrato: Boothill (Honkai: Star Rail)."
  },
  {
    id: "cd-mori", house: "cervos", img: img("cervos-mori"),
    name: "Kaito Mori", title: "O Mensageiro",
    desc: "Entregador de jaqueta e moto de corrida. Não pergunta o que leva, só quanto pagam. Conhece cada atalho entre docas, anéis e túneis de manutenção.",
    pista: "Um entregador de capacete que nunca desce da moto.",
    gmNotes: "Retrato: o Mensageiro (Akudama Drive)."
  },
  {
    id: "cd-sorova", house: "cervos", img: img("cervos-sorova"),
    name: "Lena \"Fiação\" Sorova", title: "A Netrunner",
    desc: "Netrunner de cabelo prateado com implantes na nuca. Mantém os retransmissores dos Cervos e vende o que passa por eles. Sonha em largar tudo e ir morar na lua.",
    pista: "Uma moça de cabelo prateado com cabos ligados na nuca.",
    gmNotes: "Retrato: Lucy (Cyberpunk: Edgerunners)."
  },
  {
    id: "cd-venn", house: "cervos", img: img("cervos-venn"), imgX: 31, imgY: 4, imgZoom: 190,
    name: "Conselheiro Augustin Venn", title: "O Mestre dos Sinais",
    desc: "Velho conselheiro dos Cervos, responsável pela rede de retransmissores do setor. Metade do rosto é circuito e a mão direita é de porcelana e aço. Dizem que ele lê cada mensagem antes do destinatário.",
    pista: "Um velho de óculos, com meio rosto de circuitos e uma mão mecânica que brilha.",
    gmNotes: "Retrato: arte enviada pelo mestre (velho de óculos com implantes no rosto e mão robótica projetando uma rede).\nSegredo: vende a mesma informação para as três casas, com atraso calculado para cada uma."
  },
  {
    id: "cd-kael", house: "cervos", img: img("cervos-kael"), imgX: 50, imgY: 17, imgZoom: 240,
    name: "Dorian Kael", title: "O Correspondente",
    desc: "Ex-correspondente de guerra. Cobriu as campanhas dos Falcões de perto e voltou com as fotos e com o tapa-olho. Hoje vende provas, segredos e silêncios pelas rotas dos Cervos.",
    pista: "Um homem de tapa-olho marcado com um X, cercado de recortes de jornal e fotos de guerra.",
    gmNotes: "Retrato: arte enviada pelo mestre (homem de tapa-olho com X, traje de placas verdes e fotos de guerra ao fundo).\nSegredo: tem as fotos do incidente que Varga plantou para reacender a última guerra. Ainda não decidiu a quem vender."
  },
  {
    id: "cd-adler", house: "cervos", img: img("cervos-adler"), imgX: 57, imgY: 0, imgZoom: 260,
    name: "Silas \"Escorpião\" Adler", title: "O Cão de Guarda",
    desc: "O mais modificado dos Cervos: braços, coluna e uma cauda-lâmina segmentada. Escolta os comboios que nem Rocha aceita e exibe as próteses como troféus. Fala pouco e cobra adiantado.",
    pista: "Um homem de peito aberto, braços de metal e uma cauda de lâminas.",
    gmNotes: "Retrato: arte enviada pelo mestre (homem de peito aberto, braços mecânicos, cauda segmentada e uma arma longa).\nSegredo: as próteses saíram dos laboratórios dos Leões, em troca de rotas livres para as cargas de Kreuz."
  }
];

/** Links between NPCs. They start hidden from the players. */
export const DEFAULT_LINKS = [
  { id: "l-voss-halvard", a: "fv-halvard", b: "fv-voss", kind: "comando", label: "Braço direito", dir: "ab" },
  { id: "l-voss-kask", a: "fv-voss", b: "fv-kask", kind: "rival", label: "Velhos rivais", dir: "none" },
  { id: "l-asch-brandt", a: "fv-asch", b: "fv-brandt", kind: "afeto", label: "Criou", dir: "ab" },
  { id: "l-lenz-voss", a: "fv-lenz", b: "fv-voss", kind: "contrato", label: "Planeja as guerras", dir: "ab" },
  { id: "l-haldane-kreuz", a: "la-haldane", b: "la-kreuz", kind: "suspeita", label: "Experimento", dir: "ab" },
  { id: "l-amari-halloway", a: "la-amari", b: "la-halloway", kind: "comando", label: "Chefe", dir: "ab" },
  { id: "l-mor-ludovic", a: "la-mor", b: "la-ludovic", kind: "aliado", label: "Projetam juntos", dir: "none" },
  { id: "l-valtari-rocha", a: "cd-rocha", b: "cd-valtari", kind: "contrato", label: "Guarda-costas", dir: "ab" },
  { id: "l-mori-sorova", a: "cd-mori", b: "cd-sorova", kind: "aliado", label: "Parceiros", dir: "none" },
  { id: "l-holt-haldane", a: "cd-holt", b: "la-haldane", kind: "inimigo", label: "Dívida de sangue", dir: "ab" },
  { id: "l-valtari-voss", a: "cd-valtari", b: "fv-voss", kind: "contrato", label: "Fornecedora", dir: "ab" },
  { id: "l-kreuz-kid07", a: "la-kreuz", b: "cd-kid07", kind: "divida", label: "Contrabando", dir: "both" },
  /* 1.1.0 */
  { id: "l-varga-voss", a: "fv-varga", b: "fv-voss", kind: "comando", label: "Enviado", dir: "ba" },
  { id: "l-grell-haldane", a: "la-haldane", b: "fv-grell", kind: "suspeita", label: "Cobaia", dir: "ab" },
  { id: "l-morrow-valtari", a: "fv-morrow", b: "cd-valtari", kind: "divida", label: "Deve uma fortuna", dir: "ab" },
  { id: "l-drakov-brandt", a: "fv-brandt", b: "fv-drakov", kind: "comando", label: "Ala de mechas", dir: "ab" },
  { id: "l-marlowe-kreuz", a: "la-kreuz", b: "la-marlowe", kind: "comando", label: "Protegido", dir: "ab" },
  { id: "l-brenner-haldane", a: "la-brenner", b: "la-haldane", kind: "contrato", label: "Testa o soro", dir: "ab" },
  { id: "l-varela-amari", a: "la-varela", b: "la-amari", kind: "contrato", label: "Testa os protótipos", dir: "ab" },
  { id: "l-reyes-halloway", a: "la-reyes", b: "la-halloway", kind: "aliado", label: "Mesmo canteiro", dir: "none" },
  { id: "l-venn-sorova", a: "cd-venn", b: "cd-sorova", kind: "comando", label: "Chefe", dir: "ab" },
  { id: "l-kael-varga", a: "cd-kael", b: "fv-varga", kind: "suspeita", label: "Tem as fotos", dir: "ab" },
  { id: "l-adler-rocha", a: "cd-adler", b: "cd-rocha", kind: "rival", label: "Disputam escoltas", dir: "none" }
].map(l => ({ ...l, hidden: true }));
