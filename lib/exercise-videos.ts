import {
  SYSTEM_EXERCISE_CATALOG,
  findCatalogExerciseByName,
  normalizeSearchText,
  slugifyText,
} from './exercise-catalog';

const GYM_VISUAL_CDN_BASE =
  'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/';
const FREE_HD_VIDEO_CDN_BASE =
  'https://raw.githubusercontent.com/namnq/workout-free-videos/main/';

// 41 vídeos reais em loop HD 720p H.264 (CC0-1.0 Public Domain)
const HD_MP4_BY_CATALOG_ID: Record<string, string> = {
  'supino-reto-halteres': 'media/video/dumbbell-bench-press.mp4',
  'supino-inclinado-barra': 'media/video/incline-bench-press.mp4',
  'mergulho-paralelas-peito': 'media/video/chest-dip.mp4',
  'puxada-neutra-aberta': 'media/video/lat-pull-down.mp4',
  'puxada-pronada': 'media/video/lat-pull-down.mp4',
  'remada-cavalinho-aberta': 'media/video/machine-t-bar-row.mp4',
  'remada-baixa-neutra': 'media/video/seated-cable-row.mp4',
  'remada-baixa': 'media/video/seated-cable-row.mp4',
  'pulldown-polia-corda': 'media/video/straight-arm-lat-pull-down.mp4',
  'remada-curvada-barra': 'media/video/bent-over-row.mp4',
  'barra-fixa-pronada': 'media/video/wide-grip-pull-up.mp4',
  'extensao-lombar-banco': 'media/video/hyperextension.mp4',
  'desenvolvimento-militar-barra': 'media/video/military-press.mp4',
  'elevacao-lateral': 'media/video/dumbbell-lateral-raise.mp4',
  'crucifixo-inverso-polia': 'media/video/bent-over-low-pulley-rear-delt-fly.mp4',
  'encolhimento-ombros-halteres': 'media/video/dumbbell-shrug.mp4',
  'rosca-direta-barra-reta': 'media/video/standing-barbell-curl.mp4',
  'rosca-inclinada-halteres': 'media/video/incline-dumbbell-curl.mp4',
  'biceps-banco-scott': 'media/video/dumbbell-hammer-preacher-curl.mp4',
  'triceps-testa-barra-w': 'media/video/ez-bar-skullcrusher.mp4',
  'mergulho-paralelas-triceps': 'media/video/weighted-tricep-dips.mp4',
  'supino-fechado-barra': 'media/video/close-grip-bench-press.mp4',
  'rosca-inversa-barra': 'media/video/reverse-grip-barbell-curl.mp4',
  'rosca-punho-barra': 'media/video/seated-barbell-wrist-curl.mp4',
  'caminhada-fazendeiro': 'media/video/plate-pinch-carry.mp4',
  'leg-45': 'media/video/leg-press.mp4',
  'agachamento-hack': 'media/video/machine-hack-squat.mp4',
  'agachamento-livre-barra': 'media/video/barbell-back-squat.mp4',
  'cadeira-flexora': 'media/video/seated-leg-curl.mp4',
  'stiff-barra': 'media/video/stiff-leg-deadlift.mp4',
  'nordic-curl': 'media/video/nordic-hamstring-curl.mp4',
  'good-morning-barra': 'media/video/good-mornings.mp4',
  'elevacao-pelvica-barra': 'media/video/barbell-hip-thrust.mp4',
  'abducao-quadril-polia': 'media/video/cable-hip-abduction.mp4',
  'cadeira-adutora': 'media/video/hip-adduction-machine.mp4',
  'panturrilha': 'media/video/standing-machine-calf-raise.mp4',
  'panturrilha-em-pe-maquina': 'media/video/standing-machine-calf-raise.mp4',
  'panturrilha-sentado': 'media/video/seated-calf-raise.mp4',
  'panturrilha-no-leg-45': 'media/video/45-degree-leg-press-calf-raise.mp4',
  'panturrilha-pe-leg45': 'media/video/45-degree-leg-press-calf-raise.mp4',
  'abs': 'media/video/sit-up.mp4',
};

// 128 animações biomecânicas cobrindo 100% do catálogo (© Gym visual — gymvisual.com)
const ANIMATION_GIF_BY_CATALOG_ID: Record<string, string> = {
  'voador': 'videos/0596-v3xmPAR.gif',
  'supino-reto-maquina': 'videos/0577-T0yTjgW.gif',
  'supino-inclinado-halteres': 'videos/0314-ns0SIbU.gif',
  'cross-over': 'videos/0227-Pr9Rhf4.gif',
  'supino-reto-barra': 'videos/0025-EIeI8Vf.gif',
  'supino-reto-halteres': 'videos/0289-SpYC0Kp.gif',
  'supino-inclinado-barra': 'videos/0047-3TZduzM.gif',
  'supino-inclinado-maquina': 'videos/1299-jHAnWmT.gif',
  'supino-inclinado-smith': 'videos/0757-5v7KYld.gif',
  'supino-declinado-barra': 'videos/0033-GrO65fd.gif',
  'crucifixo-reto-halteres': 'videos/0308-yz9nUhF.gif',
  'cross-over-baixo': 'videos/0179-FVmZVhk.gif',
  'flexao-de-bracos': 'videos/0662-I4hDWkc.gif',
  'mergulho-paralelas-peito': 'videos/0251-9WTm7dq.gif',
  'puxada-neutra-aberta': 'videos/2330-LEprlgG.gif',
  'puxada-pronada': 'videos/0198-RVwzP10.gif',
  'puxada-supinada': 'videos/0245-xBYcQHj.gif',
  'remada-cavalinho-aberta': 'videos/1349-BgljGjd.gif',
  'remada-baixa-neutra': 'videos/0861-fUBheHs.gif',
  'remada-baixa': 'videos/0218-qcY50ZD.gif',
  'pulldown-polia-corda': 'videos/0238-x69MAlq.gif',
  'remada-curvada-barra': 'videos/0027-eZyBC3j.gif',
  'remada-unilateral-serrote': 'videos/0293-BJ0Hz5L.gif',
  'remada-articulada-maquina': 'videos/1350-7I6LNUG.gif',
  'remada-cavalinho-livre': 'videos/0049-dmgMp3n.gif',
  'barra-fixa-pronada': 'videos/0652-lBDjFxJ.gif',
  'barra-fixa-supinada': 'videos/1326-T2mxWqc.gif',
  'levantamento-terra-convencional': 'videos/0032-ila4NZS.gif',
  'extensao-lombar-banco': 'videos/0489-zhMwOwE.gif',
  'desenvolvimento-maquina': 'videos/0603-67n3r98.gif',
  'elevacao-lateral': 'videos/0334-DsgkuIt.gif',
  'crucifixo-inverso': 'videos/0602-myfUsKf.gif',
  'desenvolvimento-halteres': 'videos/0405-znQUdHY.gif',
  'desenvolvimento-militar-barra': 'videos/0091-kTbSH9h.gif',
  'desenvolvimento-arnold': 'videos/2137-Xy4jlWA.gif',
  'desenvolvimento-smith': 'videos/0766-903mzG8.gif',
  'elevacao-lateral-polia': 'videos/0192-wEulIzp.gif',
  'elevacao-lateral-maquina': 'videos/0584-dRTfGZT.gif',
  'elevacao-frontal-halteres': 'videos/0310-3eGE2JC.gif',
  'elevacao-frontal-polia': 'videos/0162-u2X71Np.gif',
  'crucifixo-inverso-polia': 'videos/0202-yUdIGNs.gif',
  'face-pull-corda': 'videos/0203-wqNPGCg.gif',
  'encolhimento-ombros-halteres': 'videos/0406-NJzBsGJ.gif',
  'remada-alta-polia': 'videos/0246-cALKspW.gif',
  'biceps-banco-scott': 'videos/0070-qOgPVf6.gif',
  'biceps-bayesian': 'videos/0190-YTur5nR.gif',
  'rosca-direta-barra-w': 'videos/0447-6TG6x2w.gif',
  'rosca-direta-barra-reta': 'videos/0031-25GPyDY.gif',
  'rosca-alternada-halteres': 'videos/0285-BU15nH4.gif',
  'rosca-martelo-halteres': 'videos/0313-slDvUAU.gif',
  'rosca-martelo-corda': 'videos/0165-HPlPoQA.gif',
  'rosca-inclinada-halteres': 'videos/0318-ae9UoXQ.gif',
  'rosca-concentrada': 'videos/0297-gvsWLQw.gif',
  'rosca-scott-maquina': 'videos/0592-b6hQYMb.gif',
  'rosca-aranha-barra': 'videos/0454-Ye5Qxb0.gif',
  'triceps-pulley': 'videos/0201-3ZflifB.gif',
  'triceps-frances': 'videos/2188-kont8Ut.gif',
  'triceps-frances-polia': 'videos/0194-2IxROQ1.gif',
  'triceps-corda-polia': 'videos/0200-dU605di.gif',
  'triceps-testa-barra-w': 'videos/0061-iZop9xO.gif',
  'triceps-testa-halteres': 'videos/0351-mpKZGWz.gif',
  'triceps-coice-polia': 'videos/0860-HEJ6DIX.gif',
  'triceps-maquina-mergulho': 'videos/1451-BRImeP8.gif',
  'mergulho-paralelas-triceps': 'videos/0814-X6C6i5Y.gif',
  'supino-fechado-barra': 'videos/0030-J6Dx1Mu.gif',
  'triceps-unilateral-polia': 'videos/1723-qRZ5S1N.gif',
  'rosca-inversa-barra': 'videos/0080-xNrS20v.gif',
  'rosca-punho-barra': 'videos/0126-82LxxkW.gif',
  'rosca-punho-inversa': 'videos/0082-LsZkfU6.gif',
  'caminhada-fazendeiro': 'videos/2133-qPEzJjA.gif',
  'rolo-de-punho': 'videos/0859-bd5b860.gif',
  'cadeira-extensora': 'videos/0585-my33uHU.gif',
  'leg-45': 'videos/1463-2Qh2J1e.gif',
  'agachamento-hack': 'videos/0743-Qa55kX1.gif',
  'agachamento-livre-barra': 'videos/0043-qXTaZnJ.gif',
  'agachamento-smith': 'videos/0770-jFtipLl.gif',
  'agachamento-bulgaro': 'videos/0410-qx4fgX7.gif',
  'afundo-halteres': 'videos/0336-RRWFUcw.gif',
  'passada-caminhando': 'videos/1460-IZVHb27.gif',
  'agachamento-frontal-barra': 'videos/0042-zG0zs85.gif',
  'agachamento-goblet': 'videos/1760-yn8yg1r.gif',
  'agachamento-pendulo': 'videos/0046-5VCj6iH.gif',
  'sissy-squat': 'videos/1489-xdYPUtE.gif',
  'cadeira-extensora-unilateral': 'videos/0585-my33uHU.gif',
  'mesa-flexora': 'videos/0586-17lJ1kr.gif',
  'cadeira-flexora': 'videos/0599-Zg3XY7P.gif',
  'stiff-barra': 'videos/0116-hrVQWvE.gif',
  'stiff-halteres': 'videos/0434-oom75KC.gif',
  'levantamento-terra-romeno': 'videos/0085-wQ2c4XD.gif',
  'nordic-curl': 'videos/3193-Vvwjz6N.gif',
  'good-morning-barra': 'videos/0044-XlZ4lAC.gif',
  'stiff-smith': 'videos/0752-UfePqpx.gif',
  'elevacao-pelvica-barra': 'videos/1409-qKBpF7I.gif',
  'elevacao-pelvica-maquina': 'videos/1409-qKBpF7I.gif',
  'elevacao-pelvica-smith': 'videos/1409-qKBpF7I.gif',
  'cadeira-abdutora': 'videos/0597-CHpahtl.gif',
  'gluteo-coice-polia': 'videos/0860-HEJ6DIX.gif',
  'subida-no-banco': 'videos/0431-aXtJhlg.gif',
  'agachamento-sumo-halter': 'videos/0413-HsvHqgf.gif',
  'terra-sumo-barra': 'videos/0117-KgI0tqW.gif',
  'ponte-de-gluteo-unilateral': 'videos/3645-rmEukuS.gif',
  'cadeira-adutora': 'videos/0598-oHsrypV.gif',
  'aducao-quadril-polia': 'videos/0168-hBGWILP.gif',
  'agachamento-sumo-barra': 'videos/0124-s7HX1BY.gif',
  'prancha-copenhagen': 'videos/1775-VO2qeJg.gif',
  'panturrilha-pe-leg45': 'videos/1372-8ozhUIZ.gif',
  'panturrilha': 'videos/0605-ykUOVze.gif',
  'panturrilha-em-pe-maquina': 'videos/0605-ykUOVze.gif',
  'panturrilha-sentado': 'videos/0594-bOOdeyc.gif',
  'panturrilha-no-leg-45': 'videos/2289-7B4F5nZ.gif',
  'panturrilha-smith': 'videos/0773-6MaEjVA.gif',
  'panturrilha-unilateral-halter': 'videos/0409-1kB3Wmk.gif',
  'abs': 'videos/0274-TFqbd8t.gif',
  'abdominal-infra-barra-fixa': 'videos/0472-I3tsCnC.gif',
  'abdominal-supra-polia': 'videos/0175-WW95auq.gif',
  'abdominal-maquina': 'videos/1452-Wgaz7pm.gif',
  'prancha-isometrica': 'videos/3665-hCjGsRQ.gif',
  'prancha-lateral': 'videos/3544-5VXmnV5.gif',
  'abdominal-bicicleta': 'videos/0003-1ZFqTDN.gif',
  'russian-twist': 'videos/0687-XVDdcoj.gif',
  'elevacao-pernas-paralelas': 'videos/0826-ZNgOYQU.gif',
  'abdominal-remador': 'videos/0507-mbkgB44.gif',
  'puxada-triangulo': 'videos/2616-4c9BhzB.gif',
  'leg-press-horizontal': 'videos/2287-V07qpXy.gif',
  'flexora-em-pe': 'videos/0795-C5jncD2.gif',
  'flexao-de-pernas-polia': 'videos/0582-nnmCTLN.gif',
  'abducao-quadril-polia': 'videos/0710-7WaDzyL.gif',
  'roda-abdominal': 'videos/0857-NAgVB3t.gif',
};

export interface ExerciseTechnicalCues {
  setup: string;
  execution: string[];
  breathing: string;
  mistakes: string[];
}

export interface ExerciseMediaGuide {
  lookupKey: string;
  catalogId?: string;
  hdVideoUrl?: string;
  animationUrl?: string;
  cues: ExerciseTechnicalCues;
  youtubeSearchUrl: string;
}

export type ParsedCustomVideo =
  | { kind: 'youtube'; embedUrl: string; originalUrl: string }
  | { kind: 'video'; srcUrl: string; originalUrl: string }
  | { kind: 'gif'; srcUrl: string; originalUrl: string }
  | { kind: 'external'; externalUrl: string };

const MUSCLE_CUES_PT: Record<string, ExerciseTechnicalCues> = {
  Peito: {
    setup:
      'Retraia e deprima as escápulas contra o encosto, mantendo o peitoral aberto, pés firmes no solo e punhos alinhados aos antebraços.',
    execution: [
      'Desça ou abra a carga de forma controlada (2 a 3 segundos) sentindo o alongamento das fibras peitorais.',
      'Mantenha os cotovelos levemente abaixo da linha dos ombros (aprox. 45° a 70°) para proteger a articulação glenoumeral.',
      'Empurre ou feche com firmeza sem desencostar os ombros do banco no topo.',
    ],
    breathing: 'Inspire na descida (excêntrica) e solte o ar ao empurrar (concêntrica).',
    mistakes: [
      'Abrir os cotovelos a 90° gerando sobrecarga no manguito rotador.',
      'Perder a retração escapular ou tirar o quadril do banco para roubar.',
    ],
  },
  Costas: {
    setup:
      'Estabilize o tronco com coluna neutra, peito estufado e abdômen firme. Segure o implemento sem tensionar excessivamente o trapézio superior.',
    execution: [
      'Inicie o movimento deprimindo/retraindo as escápulas e conduza a puxada pelos cotovelos em direção ao quadril.',
      'Segure 1 segundo no pico de contração das dorsais antes de retornar.',
      'Alongue completamente na fase excêntrica mantendo o controle da carga.',
    ],
    breathing: 'Solte o ar ao puxar a carga para perto do tronco e inspire ao alongar.',
    mistakes: [
      'Balançar a lombar usando impulso em vez de tracionar com as dorsais.',
      'Puxar apenas com os bíceps encolhendo os ombros em direção às orelhas.',
    ],
  },
  Ombros: {
    setup:
      'Mantenha o tronco estável, costelas baixas (bracing ativo) e ombros longe das orelhas. Nas elevações, deixe uma leve semiflexão nos cotovelos.',
    execution: [
      'Eleve ou desenvolva no plano escapular (levemente à frente da linha lateral do tronco) para máximo conforto articular.',
      'Conduza o movimento pelos cotovelos até a altura dos ombros (nas elevações) ou extensão controlada (nos desenvolvimentos).',
      'Controle a descida sem despencar o peso no final da repetição.',
    ],
    breathing: 'Expire durante a subida e inspire controlando o retorno.',
    mistakes: [
      'Usar impulso de quadril/joelhos para subir halteres pesados demais.',
      'Elevar o trapézio superior dominando o trabalho do deltoide.',
    ],
  },
  'Bíceps': {
    setup:
      'Fixe os cotovelos próximos às costelas (ou apoiados no banco Scott/inclinado), ombros estabilizados para trás e punhos firmes.',
    execution: [
      'Flexione os cotovelos levando a carga em arco contínuo até contrair totalmente o bíceps.',
      'Evite projetar os cotovelos excessivamente à frente para não aliviar a tensão no topo.',
      'Desça devagar estendendo quase 100% os braços na base para recrutar toda a amplitude.',
    ],
    breathing: 'Expire ao subir a carga e inspire durante a extensão controlada.',
    mistakes: [
      'Jogar o tronco para trás (gangorra) para vencer o ponto crítico.',
      'Encurtar a descida perdendo a fase excêntrica alongada.',
    ],
  },
  'Tríceps': {
    setup:
      'Trave a posição dos úmeros (braços) na lateral do corpo ou acima da cabeça conforme a variação, mantendo punhos neutros e abdômen contraído.',
    execution: [
      'Mova apenas a articulação do cotovelo até atingir a extensão completa contraindo o tríceps.',
      'Segure uma fração de segundo na extensão máxima.',
      'Retorne de forma cadenciada permitindo bom alongamento da cabeça longa/lateral sem abrir os cotovelos.',
    ],
    breathing: 'Expire ao estender os cotovelos e inspire no retorno.',
    mistakes: [
      'Movimentar os ombros para frente e para trás transformando em puxada/supino.',
      'Abrir exageradamente os cotovelos perdendo o alinhamento com o cabo ou barra.',
    ],
  },
  'Antebraço': {
    setup:
      'Apoie os antebraços com firmeza no banco/coxas ou mantenha postura ereta e escápulas firmes nas caminhadas carregadas.',
    execution: [
      'Execute amplitude máxima de flexão/extensão do punho ou mantenha pegada esmagadora constante.',
      'Controle a descida sem deixar a barra quicar nos dedos.',
    ],
    breathing: 'Respiração fluida e contínua durante toda a série.',
    mistakes: [
      'Usar movimentos curtos e rápidos sem controlar a excêntrica.',
      'Tirar o antebraço do apoio recrutando o bíceps.',
    ],
  },
  'Quadríceps': {
    setup:
      'Posicione os pés na largura confortável, calcanhares 100% plantados na plataforma/solo e ative o bracing abdominal antes de iniciar.',
    execution: [
      'Flexione joelhos e quadril mantendo os joelhos alinhados exatamente na direção da ponta dos pés.',
      'Busque a maior amplitude segura sem perder a curvatura neutra da lombar (sem retroversão pélvica excessiva).',
      'Empurre o chão/plataforma com o pé inteiro mantendo controle nos joelhos no topo (sem travar em hiperextensão).',
    ],
    breathing: 'Inspire fundo travando o core antes de descer; expire na metade final da subida.',
    mistakes: [
      'Deixar os joelhos colapsarem para dentro (valgo dinâmico).',
      'Descolar os calcanhares ou tirar o quadril do encosto no Leg Press/Hack.',
    ],
  },
  Isquiotibiais: {
    setup:
      'Nas mesas/cadeiras flexoras, alinhe o eixo da máquina exatamente com a linha do seu joelho. Nos levantamentos (Stiff/RDL), mantenha a barra colada às pernas.',
    execution: [
      'Nos Stiffs/RDL, empurre o quadril para trás (dobradiça de quadril) com joelhos semiflexionados fixos até sentir forte alongamento posterior.',
      'Nas flexoras, puxe o rolo contraindo isquiotibiais sem levantar o quadril do banco.',
      'Retorne devagar valorizando a fase excêntrica.',
    ],
    breathing: 'Expire na fase de força e inspire durante o alongamento controlado.',
    mistakes: [
      'Arredondar a coluna lombar nos exercícios livres (Stiff/RDL).',
      'Elevar o quadril na mesa flexora para compensar excesso de carga.',
    ],
  },
  'Glúteos': {
    setup:
      'Nas elevações pélvicas, apoie a borda inferior das escápulas no banco, queixo levemente recolhido e canelas verticais (90°) no topo.',
    execution: [
      'Empurre pelos calcanhares estendendo o quadril até alinhar joelhos, quadril e ombros com contração máxima dos glúteos.',
      'Mantenha as costelas conectadas ao abdômen evitando hiperextender a lombar no topo.',
      'Desça de forma controlada mantendo tensão contínua.',
    ],
    breathing: 'Solte o ar contraindo os glúteos no topo e inspire na descida.',
    mistakes: [
      'Arquear a coluna lombar olhando para o teto em vez de fazer retroversão pélvica no pico.',
      'Deixar os pés muito longe ou muito perto, transferindo o foco para posteriores ou quadríceps.',
    ],
  },
  Adutores: {
    setup:
      'Sente-se com a pelve encaixada no encosto ou estabilize o tronco na polia/solo mantendo a coluna alinhada.',
    execution: [
      'Feche a amplitude com força controlada, segurando 1 segundo na contração interna das coxas.',
      'Abra devagar até sentir um alongamento seguro dos adutores sem soltar o peso de vez.',
    ],
    breathing: 'Expire ao fechar (adução) e inspire ao abrir devagar.',
    mistakes: [
      'Bater as placas de peso usando balanço em repetições curtas.',
      'Forçar abertura brusca além da mobilidade articular atual.',
    ],
  },
  Panturrilha: {
    setup:
      'Apoie o antepé (metatarsos) com segurança na borda da plataforma deixando os calcanhares livres para descer.',
    execution: [
      'Desça tudo até sentir alongamento real do tendão e gastrocnêmio/sóleo (pausa de 1s embaixo para eliminar o reflexo elástico).',
      'Suba na ponta máxima dos pés contraindo forte por 1s no topo.',
    ],
    breathing: 'Expire ao subir na ponta dos pés e inspire alongando na base.',
    mistakes: [
      'Quicar rápido no meio do caminho aproveitando apenas a elasticidade do tendão de Aquiles.',
      'Dobrar e esticar os joelhos roubando com o quadríceps.',
    ],
  },
  'Abdômen': {
    setup:
      'Posicione a pelve e a coluna com controle consciente do core, evitando puxar o pescoço com as mãos.',
    execution: [
      'Nos abdominais dinâmicos, enrole a coluna torácica aproximando as costelas da pelve (ou a pelve das costelas no infra).',
      'Nas pranchas/roda, mantenha glúteos e reto abdominal travados impedindo que a lombar afunde.',
    ],
    breathing: 'Solte todo o ar espremendo o abdômen na contração máxima.',
    mistakes: [
      'Flexionar apenas o quadril com coluna reta sobrecarregando o iliopsoas.',
      'Puxar a nuca com os braços gerando tensão cervical.',
    ],
  },
};

const DEFAULT_GENERIC_CUES: ExerciseTechnicalCues = {
  setup:
    'Ajuste a altura e a distância do equipamento para sua antropometria, estabilize as escápulas e ative o core antes da primeira repetição.',
  execution: [
    'Execute a fase concêntrica com firmeza mantendo alinhamento articular.',
    'Segure brevemente o pico de contração do músculo-alvo.',
    'Controle a fase excêntrica por 2 a 3 segundos em amplitude completa e segura.',
  ],
  breathing: 'Expire na fase de maior esforço e inspire durante o retorno controlado.',
  mistakes: [
    'Usar impulso excessivo do tronco comprometendo a técnica.',
    'Encurtar a amplitude para mover mais carga sem controle muscular.',
  ],
};

export function getVideoStorageKeyForExercise(params: {
  catalogId?: string;
  name: string;
}): string {
  if (params.catalogId && params.catalogId.trim()) {
    return params.catalogId.trim();
  }
  const matched = findCatalogExerciseByName(params.name, SYSTEM_EXERCISE_CATALOG);
  if (matched) return matched.id;
  return `name:${slugifyText(params.name)}`;
}

export function buildYoutubeSearchUrl(exerciseName: string): string {
  const q = `como fazer ${exerciseName} execução correta musculação`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
}

export function parseCustomVideoUrl(
  rawUrl: string | undefined | null
): ParsedCustomVideo | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 600) return null;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }

  if (url.protocol !== 'https:') {
    return null;
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, '');

  // YouTube (watch, shorts, embed, youtu.be)
  if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'youtube-nocookie.com' ||
    host === 'youtu.be'
  ) {
    let videoId = '';
    if (host === 'youtu.be') {
      videoId = url.pathname.split('/').filter(Boolean)[0] ?? '';
    } else if (url.pathname.startsWith('/shorts/')) {
      videoId = url.pathname.split('/')[2] ?? '';
    } else if (url.pathname.startsWith('/embed/')) {
      videoId = url.pathname.split('/')[2] ?? '';
    } else {
      videoId = url.searchParams.get('v') ?? '';
    }

    if (/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
      return {
        kind: 'youtube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1`,
        originalUrl: trimmed,
      };
    }
  }

  const lowerPath = url.pathname.toLowerCase();
  if (/\.(mp4|webm|ogg|mov)$/.test(lowerPath)) {
    return {
      kind: 'video',
      srcUrl: url.toString(),
      originalUrl: trimmed,
    };
  }

  if (/\.(gif|webp)$/.test(lowerPath)) {
    return {
      kind: 'gif',
      srcUrl: url.toString(),
      originalUrl: trimmed,
    };
  }

  return {
    kind: 'external',
    externalUrl: url.toString(),
  };
}

export function resolveExerciseMediaGuide(params: {
  catalogId?: string;
  name: string;
  muscleGroup: string;
}): ExerciseMediaGuide {
  const matchedCatalog =
    (params.catalogId
      ? SYSTEM_EXERCISE_CATALOG.find((c) => c.id === params.catalogId)
      : undefined) ??
    findCatalogExerciseByName(params.name, SYSTEM_EXERCISE_CATALOG);

  const resolvedId = matchedCatalog?.id;
  const hdRel = resolvedId ? HD_MP4_BY_CATALOG_ID[resolvedId] : undefined;
  const gifRel = resolvedId
    ? ANIMATION_GIF_BY_CATALOG_ID[resolvedId]
    : undefined;

  const muscleKey = Object.keys(MUSCLE_CUES_PT).find(
    (k) => normalizeSearchText(k) === normalizeSearchText(params.muscleGroup)
  );
  const cues = muscleKey
    ? MUSCLE_CUES_PT[muscleKey]
    : matchedCatalog && MUSCLE_CUES_PT[matchedCatalog.muscleGroup]
      ? MUSCLE_CUES_PT[matchedCatalog.muscleGroup]
      : DEFAULT_GENERIC_CUES;

  return {
    lookupKey: getVideoStorageKeyForExercise({
      catalogId: resolvedId ?? params.catalogId,
      name: params.name,
    }),
    catalogId: resolvedId,
    hdVideoUrl: hdRel ? `${FREE_HD_VIDEO_CDN_BASE}${hdRel}` : undefined,
    animationUrl: gifRel ? `${GYM_VISUAL_CDN_BASE}${gifRel}` : undefined,
    cues,
    youtubeSearchUrl: buildYoutubeSearchUrl(params.name),
  };
}
