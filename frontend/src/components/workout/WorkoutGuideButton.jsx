import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import GoogleIcon, { CheckCircle2, Cpu, Info, Trophy, X } from '../GoogleIcon';
import { useI18n } from '../../i18n/I18nContext';

const BORG_HINTS = {
  pt: {
    easy: 'Esforço bem leve: respiração solta, dá para conversar frases inteiras sem esforço.',
    moderate: 'Ritmo confortável e sustentado: respiração ritmada, você consegue falar frases curtas.',
    steady: 'Esforço firme e controlado: exige foco para manter o passo, sem chegar à exaustão.',
    hard: 'Alta intensidade: desconforto muscular claro — respeite as recuperações para manter a qualidade.'
  },
  en: {
    easy: 'Very light effort: relaxed breathing, easy to hold a full conversation.',
    moderate: 'Steady aerobic effort: rhythmic breathing, short sentences feel comfortable.',
    steady: 'Firm controlled effort: focused pacing, tough yet sustainable through the block.',
    hard: 'High intensity: clear muscular strain — honor recoveries to keep form sharp.'
  },
  es: {
    easy: 'Esfuerzo muy suave: respiración tranquila, puedes hablar con normalidad.',
    moderate: 'Ritmo cómodo y estable: puedes decir frases cortas sin ahogarte.',
    steady: 'Esfuerzo firme controlado: respiración profunda, sostenible todo el bloque.',
    hard: 'Alta intensidad: exigencia alta — respeta las recuperaciones para sostener la técnica.'
  }
};

function hashSeed(input) {
  const str = String(input || 'efra');
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pickVariant(seed, list) {
  if (!Array.isArray(list) || list.length === 0) return '';
  return list[seed % list.length];
}

function diffIsoDays(fromIso, toIso) {
  if (!fromIso || !toIso) return null;
  const a = new Date(`${fromIso}T12:00:00`);
  const b = new Date(`${toIso}T12:00:00`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

function formatKmShort(val) {
  const num = Number(val || 0);
  if (num <= 0) return '0';
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
}

const STIMULUS_VARIANTS = {
  strength: {
    category: 'Força, Estabilidade & Proteção',
    lines: [
      'Esse trabalho fortalece tendões, quadris e core para que suas articulações aguentem o volume das próximas semanas sem dor.',
      'Músculos estabilizadores fortes evitam que você perca postura quando o cansaço bate no fim de um treino longo ou de uma prova.',
      'Pense nessa sessão como seu seguro contra lesões: ela dá estrutura para você correr, pedalar ou nadar mais rápido com segurança.',
      'Equilibra a musculatura que mais sofre na repetição do treino e deixa cada movimento mais firme e eficiente.'
    ]
  },
  multisport: {
    category: 'Transição & Ritmo Combinado',
    lines: [
      'Prepara corpo e cabeça para trocar de modalidade sem estranhar a sensação de perna pesada logo após a transição.',
      'Ajuda você a encontrar seu ritmo ideal já nos primeiros minutos da segunda etapa, sem sair forte demais nem travar.',
      'Simula o desafio real de provas combinadas, ensinando o corpo a manter técnica limpa mesmo já cansado.'
    ]
  },
  sprints: {
    category: 'Ativação Neuromuscular',
    lines: [
      'São acelerações bem curtas com descanso longo entre elas: quase não cansam, mas “acordam” as pernas e deixam o giro rápido e leve.',
      'Funciona como um toque de velocidade sem desgaste — você melhora a coordenação e chega inteiro para o treino seguinte.',
      'Quebra a monotonia da rodagem contínua e mantém as fibras rápidas ligadas mesmo em semanas de maior volume.',
      'Estímulos curtos assim afinam sua resposta muscular e deixam o corpo mais solto para render melhor nos próximos dias.'
    ]
  },
  deload: {
    category: 'Recuperação & Assimilação (Deload)',
    lines: [
      'É aqui que o corpo realmente absorve tudo o que você treinou antes e fica mais forte — descansar com movimento leve faz parte da evolução.',
      'Um treino solto ativa a circulação, solta a musculatura pesada e limpa o cansaço sem criar novo desgaste.',
      'Segurar o ritmo hoje garante que você chegue com energia de verdade para aproveitar os treinos mais importantes da próxima semana.',
      'Treinar leve no dia certo protege sua sequência no mês inteiro: menos fadiga hoje é mais velocidade depois.'
    ]
  },
  vo2: {
    category: 'Potência & Velocidade (VO₂ Máx)',
    lines: [
      'Esses tiros mais fortes elevam seu fôlego máximo e preparam o coração para responder rápido quando o ritmo aperta.',
      'Alternar esforço alto com pausas medidas deixa você passar bons minutos em alta velocidade mantendo boa técnica.',
      'É o treino que aumenta sua reserva de fôlego para encarar subidas, retomadas de ritmo e chegadas com mais sobra.',
      'Treina seu corpo a tolerar intensidade alta com controle, empurrando seu limite de velocidade um degrau acima.'
    ]
  },
  threshold: {
    category: 'Limiar & Ritmo Forte Sustentado',
    lines: [
      'Ensina seu corpo a sustentar um ritmo forte por mais tempo antes que as pernas comecem a queimar e pedir arrego.',
      'Você treina bem naquela linha em que o esforço é exigente, mas ainda controlável — é o que mais dá segurança para manter ritmo firme na prova.',
      'Blocos em limiar ou Sweet Spot dão ótimo retorno físico sem cobrar a exaustão extrema de tiros máximos.',
      'Aumenta sua resistência ao esforço contínuo e prepara a mente para não baixar o passo nos momentos mais duros.'
    ]
  },
  torque: {
    category: 'Força Específica & Torque',
    lines: [
      'Sustentar marchas ou subidas com cadência controlada gera força direto no movimento do esporte, sem depender só de academia.',
      'Dá firmeza para enfrentar vento contra e aclives sem fazer o batimento cardíaco disparar logo no início.',
      'Combina força muscular limpa com controle de respiração para deixar cada pedalada ou passada mais potente.'
    ]
  },
  long: {
    category: 'Resistência para a Distância (Longão)',
    lines: [
      'É o treino que constrói resistência real para durar até o fim — acostuma pernas, articulações e cabeça ao tempo de prova.',
      'Ensina seu organismo a economizar energia ao longo dos quilômetros e serve de ensaio real de hidratação e ritmo constante.',
      'Comece com controle consciente no início para sentir o corpo responder bem e conseguir sustentar até a última parte.',
      'Sessões contínuas mais longas criam a casca física que garante que seu ritmo não caia na metade final.'
    ]
  },
  tempo: {
    category: 'Ritmo Firme (Tempo / Z3)',
    lines: [
      'Fica no meio do caminho entre o trote leve e a força máxima: acostuma você a rodar num passo firme e contínuo sem perder o fôlego.',
      'Melhora sua economia de movimento em ritmo moderado-forte, deixando um ritmo exigente parecer cada vez mais natural.',
      'Dá confiança para manter velocidade estável por blocos longos sem oscilar.'
    ]
  },
  swim: {
    category: 'Técnica & Economia na Água',
    lines: [
      'Na piscina, deslizar bem e alinhar o corpo economiza muito mais energia do que bater braço com força.',
      'Cada série ajuda você a encaixar respiração tranquila, apoio firme na água e ritmo constante sem sobrecarga articular.',
      'Soma excelente lastro cardiorrespiratório aliviando o impacto nas pernas para o resto da semana.'
    ]
  },
  base: {
    category: 'Base Aeróbia & Consistência',
    lines: [
      'Construção limpa de fôlego com desgaste baixo: fortalece seu condicionamento base e acelera sua recuperação entre dias fortes.',
      'É o tijolo diário da sua evolução — quanto melhor sua base aeróbia, mais fácil fica suportar ritmo mais rápido depois.',
      'Treinos controlados assim mantêm você consistente semana após semana sem sobrecarregar tendões e joelhos.',
      'Permite focar em postura, respiração calma e cadência redonda enquanto acumula volume de qualidade.'
    ]
  }
};

function resolveActiveEvent(events, targetGoalId) {
  if (!Array.isArray(events) || events.length === 0) {
    return { event: null, upcomingEvent: null, isLinked: false };
  }
  const linked =
    targetGoalId != null
      ? events.find((e) => Number(e.id) === Number(targetGoalId)) || null
      : null;
  const upcomingEvent = events.find((e) => Number(e.daysRemaining ?? -1) >= 0) || null;
  return {
    event: linked,
    upcomingEvent,
    isLinked: Boolean(linked)
  };
}

function buildRealProgressSummary(ev) {
  if (!ev) return '';
  const completed = Number(ev.completedWorkoutsCount ?? 0);
  const partial = Number(ev.partialWorkoutsCount ?? 0);
  const missed = Number(ev.missedWorkoutsCount ?? 0);
  const total = Number(ev.totalWorkoutsCount ?? 0);
  const pct = Number(ev.progressPct ?? 0);
  const execKm = Number(ev.executedTotalKm ?? 0);

  if (total <= 0) return '';
  if (completed === 0 && partial === 0) {
    return `Ainda não há treinos concluídos registrados neste plano (0/${total}) — ótimo momento para dar o primeiro passo com consistência.`;
  }
  const kmBit = execKm > 0 ? ` e ${formatKmShort(execKm)} km realizados` : '';
  if (pct >= 75) {
    return `Você já cumpriu ${completed} de ${total} treinos (${pct}% do ciclo${kmBit}) — consistência forte e lastro construído!`;
  }
  if (missed > completed + partial && missed >= 2) {
    return `Você concluiu ${completed} de ${total} treinos até aqui${kmBit}. Sem culpa pelo que ficou para trás: o foco é seguir firme daqui para frente.`;
  }
  return `Progresso até aqui: ${completed} de ${total} treinos concluídos (${pct}%${kmBit}). Cada sessão bem feita aproxima você da meta.`;
}

function buildRaceDayTalk(ev, title, isTodayRace, isPastRace, plannedValues, seed) {
  const eventName = ev?.title || title.replace(/^PROVA ALVO:\s*/i, '').trim() || 'sua prova';
  const completed = Number(ev?.completedWorkoutsCount ?? 0);
  const partial = Number(ev?.partialWorkoutsCount ?? 0);
  const total = Number(ev?.totalWorkoutsCount ?? 0);
  const pct = Number(ev?.progressPct ?? 0);
  const execKm = Number(ev?.executedTotalKm ?? 0);
  const daysFromToday = ev?.daysRemaining;

  const doneSessions = completed + partial;
  const kmInfo = execKm > 0 ? ` (${formatKmShort(execKm)} km acumulados)` : '';

  if (isPastRace) {
    return {
      coachTitle: 'Resumo da Prova',
      coachText:
        doneSessions > 0
          ? `Você fechou a preparação para "${eventName}" com ${completed}/${total} treinos concluídos${kmInfo}. Todo ciclo deixa aprendizado real para o próximo desafio!`
          : `Data marcada para "${eventName}". Se realizou a prova, registre o resultado no card para salvar suas métricas e conquistas!`
    };
  }

  if (isTodayRace) {
    if (pct >= 70 || (total > 0 && doneSessions >= Math.ceil(total * 0.6))) {
      return {
        coachTitle: 'Palavra do Treinador — Hoje é Dia de Prova!',
        coachText: pickVariant(seed, [
          `Chegou o grande dia de "${eventName}"! Você cumpriu ${completed} de ${total} treinos${kmInfo} — o trabalho duro já está feito no seu corpo. Confie no seu lastro, segure a empolgação no primeiro trecho e aproveite o seu melhor ritmo até cruzar a chegada!`,
          `Hoje é dia de colher o que você plantou rumo a "${eventName}"! Com ${pct}% da preparação entregue (${completed}/${total} treinos${kmInfo}), não precisa inventar nada novo: largue controlado, encaixe a respiração e deixe sua força aparecer na segunda metade.`
        ])
      };
    }
    if (doneSessions > 0) {
      return {
        coachTitle: 'Palavra do Treinador — Confiança na Largada!',
        coachText: `Chegou o dia de "${eventName}"! Você somou ${doneSessions} treino(s) e ${formatKmShort(execKm)} km na preparação. Hoje não é dia de se cobrar perfeição — entre leve, largue um passo abaixo do seu limite para não cansar cedo e cresça com inteligência até a chegada!`
      };
    }
    return {
      coachTitle: 'Palavra do Treinador — Dia de Prova!',
      coachText: `Hoje é dia de viver "${eventName}"! Comece mais conservador do que a vontade pede nos primeiros minutos, mantenha o sorriso e a hidratação em dia, e deixe o ritmo fluir com segurança até a linha de chegada.`
    };
  }

  // Future race-day card visible on calendar
  const daysText = daysFromToday != null && daysFromToday > 0 ? `Faltam ${daysFromToday} dias` : 'Dia do objetivo';
  if (doneSessions > 0) {
    return {
      coachTitle: `Rumo a "${eventName}" • ${daysText}`,
      coachText: `Aqui é onde todo o seu esforço vai brilhar! Até agora você já completou ${completed} de ${total} treinos${kmInfo}. Mantenha a constância semana a semana até chegar aqui — na hora da largada, a disciplina de hoje vira confiança na pista.`
    };
  }
  const distText = plannedValues?.distanceKm ? ` de ${plannedValues.distanceKm} km` : '';
  return {
    coachTitle: `Seu Grande Alvo • ${daysText}`,
    coachText: `Esta é a data do seu desafio${distText} em "${eventName}". Cada treino que você cumprir nas semanas até lá vai construir fôlego, força e segurança para você cruzar a chegada forte e inteiro. Vamos construir passo a passo!`
  };
}

function buildEventCoherenceText(eventMatch, stimulusKey, workoutDate, seed) {
  if (!eventMatch?.event) return null;
  const ev = eventMatch.event;
  const title = ev.title || 'seu evento';
  const progressLine = buildRealProgressSummary(ev);
  const daysToEventFromWorkout = workoutDate && ev.targetDate ? diffIsoDays(workoutDate, ev.targetDate) : ev.daysRemaining;
  const phase = ev.currentPhase ? ` (${ev.currentPhase})` : '';

  let timeText = '';
  if (daysToEventFromWorkout != null && daysToEventFromWorkout < 0) {
    timeText = `Treino fora/após a data de "${title}".`;
  } else if (daysToEventFromWorkout != null && daysToEventFromWorkout <= 14) {
    if (stimulusKey === 'deload' || stimulusKey === 'sprints' || stimulusKey === 'base') {
      timeText = `Na reta final (${daysToEventFromWorkout}d antes de "${title}"${phase}), esse estímulo tira o peso das pernas sem perder agilidade para a prova.`;
    } else {
      timeText = `A ${daysToEventFromWorkout} dias de "${title}"${phase}, faça exatamente o prescrito sem exagerar no ritmo para chegar inteiro na largada.`;
    }
  } else if (daysToEventFromWorkout != null && daysToEventFromWorkout <= 60) {
    if (stimulusKey === 'long' || stimulusKey === 'threshold' || stimulusKey === 'tempo') {
      timeText = `A ${daysToEventFromWorkout} dias de "${title}"${phase}, esse treino constrói diretamente a resistência que você vai usar no dia da prova.`;
    } else if (stimulusKey === 'deload') {
      timeText = `A ${daysToEventFromWorkout} dias de "${title}"${phase}, aliviar hoje impede fadiga acumulada nessa fase importante.`;
    } else {
      timeText = `Faltam ${daysToEventFromWorkout} dias daqui até "${title}"${phase} — treino ajustado para evoluir sem desgaste excessivo.`;
    }
  } else {
    const daysDisplay = daysToEventFromWorkout ?? ev.daysRemaining;
    const templates = [
      `Com ${daysDisplay} dias até "${title}"${phase}, o foco é construir base sólida sem pular etapas.`,
      `No caminho para "${title}" (${daysDisplay}d até a prova${phase}), cada semana soma preparo para os blocos mais fortes lá na frente.`
    ];
    timeText = pickVariant(seed, templates);
  }

  return progressLine ? `${timeText} ${progressLine}` : timeText;
}

function buildWorkoutDetailNote(title, stage2Desc) {
  const txt = `${title} ${stage2Desc}`.toLowerCase();
  if (txt.includes('simulado')) {
    return 'Aproveite também para testar hidratação, nutrição e roupa exatamente como pretende usar no dia da prova.';
  }
  if (txt.includes('educativo') || txt.includes('técnica') || txt.includes('pedalada')) {
    return 'Capriche mais na qualidade e simetria do movimento do que na velocidade final.';
  }
  if (txt.includes('soltura')) {
    return 'A regra aqui é terminar leve, sentindo que poderia fazer mais — nunca feche exausto uma soltura.';
  }
  if (txt.includes('fartlek')) {
    return 'As mudanças de ritmo ensinam seu corpo a acelerar e voltar a recuperar sem precisar parar.';
  }
  if (txt.includes('progressiv')) {
    return 'Comece sob controle consciente para conseguir acelerar com naturalidade apenas no terço final.';
  }
  return '';
}

function resolveWorkoutExplanation({
  workoutId,
  workoutDate,
  workoutStatus = 'PLANNED',
  title = '',
  schema,
  sessionType = '',
  plannedValues = {},
  actualValues = {},
  stage1Title = '',
  stage1Desc = '',
  stage2Title = '',
  stage2Desc = '',
  stage3Title = '',
  stage3Desc = '',
  strengthBlocks = [],
  systemDiagnosis = '',
  events = [],
  targetGoalId = null,
  lang = 'pt'
}) {
  const safeLang = BORG_HINTS[lang] ? lang : 'pt';
  const combined = `${title} ${stage1Desc} ${stage2Desc} ${sessionType}`.toLowerCase();
  const isCycling = schema?.id === 'CYCLING';
  const isSwim = schema?.id === 'SWIMMING';
  const isStrength = schema?.id === 'GYM_STRENGTH';
  const isMulti = schema?.id === 'MULTISPORT';

  const eventMatch = resolveActiveEvent(events, targetGoalId);
  const matchedEv = eventMatch?.event || null;
  const todayIso = new Date().toISOString().slice(0, 10);

  const isRaceDay =
    title.toUpperCase().includes('PROVA ALVO') ||
    sessionType === 'COMPETICAO' ||
    (eventMatch?.isLinked && workoutDate && matchedEv?.targetDate === workoutDate);

  const seed = hashSeed(`${workoutId || ''}|${title || ''}|${workoutDate || ''}`);

  let category;
  let whyHeading = 'Por que este treino existe?';
  let whyText;
  let eventNote = null;

  if (isRaceDay) {
    category = 'Dia de Prova • Competição';
    const evDate = matchedEv?.targetDate || workoutDate;
    const isTodayRace = Boolean(evDate && evDate === todayIso);
    const isPastRace = Boolean(evDate && evDate < todayIso);
    const raceTalk = buildRaceDayTalk(matchedEv, title, isTodayRace, isPastRace, plannedValues, seed);
    whyHeading = raceTalk.coachTitle;
    whyText = raceTalk.coachText;
  } else {
    const hasSprints =
      combined.includes('sprint') ||
      combined.includes('retas') ||
      combined.includes('acelera') ||
      combined.includes('neuromuscular');
    const isDeload =
      combined.includes('deload') ||
      combined.includes('regenerativ') ||
      combined.includes('soltura') ||
      combined.includes('recupera') ||
      combined.includes('transi');
    const isLong =
      combined.includes('long') ||
      combined.includes('endurance') ||
      combined.includes('simulado');
    const isHighInterval =
      sessionType === 'INTERVALADO_Z5' ||
      combined.includes('tiros') ||
      combined.includes('interval') ||
      combined.includes('vo2') ||
      combined.includes('z5');
    const isThreshold =
      combined.includes('limiar') ||
      combined.includes('sweet spot') ||
      combined.includes('z4');
    const isTempo =
      sessionType === 'TEMPO_RUN' ||
      combined.includes('tempo') ||
      combined.includes('sub-limiar') ||
      combined.includes('z3');
    const isTorque =
      combined.includes('torque') ||
      combined.includes('baixa cad') ||
      combined.includes('subida');

    let stimulusKey = 'base';
    if (isStrength) stimulusKey = 'strength';
    else if (isMulti) stimulusKey = 'multisport';
    else if (hasSprints) stimulusKey = 'sprints';
    else if (isDeload) stimulusKey = 'deload';
    else if (isHighInterval) stimulusKey = 'vo2';
    else if (isThreshold) stimulusKey = 'threshold';
    else if (isTorque) stimulusKey = 'torque';
    else if (isLong) stimulusKey = 'long';
    else if (isTempo) stimulusKey = 'tempo';
    else if (isSwim) stimulusKey = 'swim';

    const stimulus = STIMULUS_VARIANTS[stimulusKey] || STIMULUS_VARIANTS.base;
    category = stimulus.category;
    const baseWhy = pickVariant(seed, stimulus.lines);
    const microNote = buildWorkoutDetailNote(title, stage2Desc);
    whyText = microNote ? `${baseWhy} ${microNote}` : baseWhy;
    eventNote = eventMatch?.isLinked
      ? buildEventCoherenceText(eventMatch, stimulusKey, workoutDate, seed + 7)
      : null;
  }

  // Coherent execution analysis by status
  const normalizedStatus = String(workoutStatus || 'PLANNED').toUpperCase();
  let statusSummary = null;
  if (normalizedStatus === 'COMPLETED') {
    const doneBits = [];
    if (actualValues?.distanceKm != null && Number(actualValues.distanceKm) > 0) {
      doneBits.push(`${actualValues.distanceKm} km`);
    }
    if (actualValues?.durationMinutes != null && Number(actualValues.durationMinutes) > 0) {
      doneBits.push(`${actualValues.durationMinutes} min`);
    }
    if (actualValues?.pace) doneBits.push(`pace ${actualValues.pace}`);
    if (actualValues?.heartRateBpm) doneBits.push(`FC média ${actualValues.heartRateBpm} bpm`);
    statusSummary = {
      tone: 'bg-emerald-50 border-emerald-200 text-emerald-900',
      title: isRaceDay ? 'Prova concluída!' : 'Treino concluído!',
      text:
        doneBits.length > 0
          ? `Você entregou ${doneBits.join(' • ')}. Trabalho colocado na conta!`
          : 'Sessão concluída e somada ao seu ciclo de preparação.'
    };
  } else if (normalizedStatus === 'OVER_ALERT') {
    statusSummary = {
      tone: 'bg-amber-50 border-amber-200 text-amber-950',
      title: 'Atenção: acima de 120% do planejado',
      text: 'Você entregou mais volume ou tempo do que o prescrito. Capriche na hidratação, alimentação e sono antes de forçar a próxima sessão forte.'
    };
  } else if (normalizedStatus === 'PARTIAL') {
    statusSummary = {
      tone: 'bg-amber-50 border-amber-200 text-amber-950',
      title: 'Sessão parcial registrada',
      text: 'Mesmo parcial, esse estímulo já gerou adaptação válida. Não tente “dobrar” o treino de amanhã para compensar.'
    };
  } else if (normalizedStatus === 'MISSED') {
    statusSummary = {
      tone: 'bg-rose-50 border-rose-200 text-rose-900',
      title: 'Treino não realizado',
      text: 'Não tente compensar acumulando carga nos próximos dias. Siga o ciclo daqui para frente ou use Redefinir no seu Evento.'
    };
  }

  const borg = parseInt(plannedValues.borgScale, 10);
  let effortText = '';
  if (!Number.isNaN(borg) && borg > 0 && !isRaceDay) {
    const hints = BORG_HINTS[safeLang];
    const bucket = borg <= 3 ? hints.easy : borg <= 5 ? hints.moderate : borg <= 7 ? hints.steady : hints.hard;
    effortText = `Sensação alvo (PSE ${borg}/10): ${bucket}`;
  }

  const targets = [];
  if (isRaceDay) {
    if (plannedValues.distanceKm) targets.push(`Distância da prova: ${plannedValues.distanceKm} km`);
    if (plannedValues.pace) targets.push(`Ritmo de referência: ${plannedValues.pace} (comece levemente controlado)`);
    if (isCycling && plannedValues.powerWatts) {
      targets.push(`Potência alvo de prova: ~${plannedValues.powerWatts}W — evite queimar watts demais nas primeiras subidas`);
    }
    targets.push('Não teste nada novo no dia (tênis, equipamento, gel ou café da manhã já testados nos treinos).');
    targets.push('Divida o percurso na cabeça em blocos curtos e hidrate desde os primeiros postos.');
  } else {
    const hasSprints =
      combined.includes('sprint') ||
      combined.includes('retas') ||
      combined.includes('acelera') ||
      combined.includes('neuromuscular');
    if (plannedValues.distanceKm) targets.push(`Meta de distância: ${plannedValues.distanceKm} km`);
    if (plannedValues.durationMinutes) targets.push(`Duração estimada: ${plannedValues.durationMinutes} min`);
    if (isCycling && plannedValues.powerWatts) {
      const ftpNote = plannedValues.ftpPercent ? ` (${plannedValues.ftpPercent}% FTP)` : '';
      if (hasSprints) {
        targets.push(
          `Base contínua em ~${plannedValues.powerWatts}W${ftpNote}; nos sprints curtos, acelere livremente sem segurar em ${plannedValues.powerWatts}W`
        );
      } else {
        targets.push(`Potência média alvo: ${plannedValues.powerWatts}W${ftpNote}`);
      }
    } else if (plannedValues.pace) {
      targets.push(`Ritmo de referência: ${plannedValues.pace}`);
    }
    if (plannedValues.heartRateZone) {
      const bpmText = plannedValues.heartRateBpm ? ` (~${plannedValues.heartRateBpm} bpm)` : '';
      targets.push(`Zona cardíaca: ${plannedValues.heartRateZone}${bpmText}`);
    }
    if (plannedValues.cadence) {
      targets.push(`Cadência base: ${plannedValues.cadence} ${isCycling ? 'rpm' : 'spm'}`);
    }
  }

  const stages = [];
  if (!isStrength && !isMulti) {
    if (stage1Desc) stages.push({ title: stage1Title || 'Etapa 1', desc: stage1Desc });
    if (stage2Desc) stages.push({ title: stage2Title || 'Etapa 2', desc: stage2Desc });
    if (stage3Desc) stages.push({ title: stage3Title || 'Etapa 3', desc: stage3Desc });
  } else if (isStrength && Array.isArray(strengthBlocks) && strengthBlocks.length > 0) {
    strengthBlocks.slice(0, 5).forEach((b, idx) => {
      const name = b.exerciseName || b.blockName || `Bloco ${idx + 1}`;
      const detail = `${b.sets || '-'}×${b.reps || '-'}${b.loadKg && b.loadKg !== '0' ? ` • ${b.loadKg} kg` : ''}`;
      stages.push({ title: b.blockName || `Bloco ${idx + 1}`, desc: `${name} (${detail})` });
    });
  }

  return {
    isRaceDay,
    isStandalone: !isRaceDay && targetGoalId == null,
    category,
    whyHeading,
    whyText,
    eventMatch,
    eventNote,
    statusSummary,
    isFutureOrPlanned: normalizedStatus === 'PLANNED',
    effortText,
    targets,
    stages,
    systemDiagnosis
  };
}

/**
 * Interactive coach button that explains why a prescribed workout exists,
 * connects it coherently to the active Event/status/executed workouts,
 * and delivers real, varied coaching (including motivating race-day guidance).
 */
export default function WorkoutGuideButton({
  variant = 'pill', // 'pill' | 'cornerIcon'
  buttonClassName = '',
  workoutId,
  workoutDate,
  workoutStatus = 'PLANNED',
  targetGoalId = null,
  events,
  athleteId,
  title,
  schema,
  sessionType,
  plannedValues,
  actualValues,
  stage1Title,
  stage1Desc,
  stage2Title,
  stage2Desc,
  stage3Title,
  stage3Desc,
  strengthBlocks,
  systemDiagnosis
}) {
  const { lang } = useI18n();
  const [open, setOpen] = useState(false);
  const [fetchedEvents, setFetchedEvents] = useState([]);

  useEffect(() => {
    if (!open || (Array.isArray(events) && events.length > 0) || !athleteId) return undefined;
    let active = true;
    fetch(`/api/events?athleteId=${athleteId}`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : []))
      .then((list) => {
        if (active && Array.isArray(list)) {
          const todayIso = new Date().toISOString().slice(0, 10);
          const sorted = [...list].sort((a, b) => {
            const aUp = a.targetDate && a.targetDate >= todayIso;
            const bUp = b.targetDate && b.targetDate >= todayIso;
            if (aUp !== bUp) return aUp ? -1 : 1;
            return String(a.targetDate || '').localeCompare(String(b.targetDate || ''));
          });
          setFetchedEvents(sorted);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, events, athleteId]);

  const effectiveEvents = Array.isArray(events) && events.length > 0 ? events : fetchedEvents;

  const guide = useMemo(
    () =>
      resolveWorkoutExplanation({
        workoutId,
        workoutDate,
        workoutStatus,
        title,
        schema,
        sessionType,
        plannedValues,
        actualValues,
        stage1Title,
        stage1Desc,
        stage2Title,
        stage2Desc,
        stage3Title,
        stage3Desc,
        strengthBlocks,
        systemDiagnosis,
        events: effectiveEvents,
        targetGoalId,
        lang
      }),
    [
      workoutId,
      workoutDate,
      workoutStatus,
      title,
      schema,
      sessionType,
      plannedValues,
      actualValues,
      stage1Title,
      stage1Desc,
      stage2Title,
      stage2Desc,
      stage3Title,
      stage3Desc,
      strengthBlocks,
      systemDiagnosis,
      effectiveEvents,
      targetGoalId,
      lang
    ]
  );

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <>
      {variant === 'cornerIcon' ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpen(true);
          }}
          style={{ WebkitTapHighlightColor: 'transparent' }}
          className={`p-1.5 md:p-1 rounded-lg hover:scale-105 active:scale-95 transition cursor-pointer flex items-center justify-center select-none ${buttonClassName}`}
          title="Explicação: por que este treino existe e como executar"
          aria-label="Explicação do treino"
        >
          <Info className="w-4 h-4 md:w-3.5 md:h-3.5" />
        </button>
      ) : (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpen(true);
          }}
          style={{ WebkitTapHighlightColor: 'transparent' }}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-50 hover:bg-orange-100 border border-orange-200 text-[#EA580C] text-[11px] font-sans font-semibold transition active:scale-95 cursor-pointer select-none"
          title="Explicação: por que este treino existe e como executar"
        >
          <Info className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
          <span>Entender treino</span>
        </button>
      )}

      {open && typeof document !== 'undefined' && createPortal(
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[120] bg-slate-900/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="Explicação do Treino"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl p-4 sm:p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5 font-sans max-h-[88dvh] overflow-y-auto space-y-3"
          >
            <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto sm:hidden" />

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  guide.isRaceDay ? 'bg-gradient-to-br from-[#F97316] to-[#EA580C]' : 'bg-[#111827]'
                }`}>
                  {guide.isRaceDay ? (
                    <Trophy className="w-4.5 h-4.5 text-white" />
                  ) : (
                    <GoogleIcon name={schema?.icon || 'fitness_center'} className="w-4.5 h-4.5 text-[#F97316]" />
                  )}
                </div>
                <div className="min-w-0">
                  <span className={`inline-block text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md mb-1 ${
                    guide.isRaceDay
                      ? 'bg-[#111827] text-[#FB923C]'
                      : 'text-[#EA580C] bg-orange-50'
                  }`}>
                    {guide.category}
                  </span>
                  <h3 className="text-base font-bold font-['Outfit'] text-[#111827] leading-snug">
                    {title || schema?.label || 'Explicação do Treino'}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fechar"
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center shrink-0 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Evento em Andamento (somente se vinculado) OU aviso de Treino Avulso fora da planilha */}
            {!guide.isRaceDay && guide.eventMatch?.isLinked && guide.eventMatch?.event && guide.eventNote && (
              <div className="rounded-xl border border-slate-200 bg-[#111827] text-white p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#FB923C] truncate">
                    <Trophy className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{guide.eventMatch.event.title}</span>
                  </span>
                  {guide.eventMatch.event.daysRemaining != null && guide.eventMatch.event.daysRemaining >= 0 && (
                    <span className="shrink-0 text-[10px] font-semibold tabular-nums px-2 py-0.5 rounded-full bg-white/10 text-slate-200">
                      {guide.eventMatch.event.daysRemaining === 0
                        ? 'Hoje!'
                        : `Faltam ${guide.eventMatch.event.daysRemaining}d`}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{guide.eventNote}</p>
              </div>
            )}

            {!guide.isRaceDay && guide.isStandalone && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-xs space-y-1 text-amber-950">
                <div className="font-bold flex items-center justify-between gap-2">
                  <span>Treino avulso • Fora da planilha</span>
                  {guide.eventMatch?.upcomingEvent && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 shrink-0">
                      Evento ativo: {guide.eventMatch.upcomingEvent.title}
                    </span>
                  )}
                </div>
                <p className="leading-relaxed text-amber-900/90">
                  {guide.eventMatch?.upcomingEvent
                    ? `Esta sessão não pertence a "${guide.eventMatch.upcomingEvent.title}" (${guide.eventMatch.upcomingEvent.daysRemaining != null && guide.eventMatch.upcomingEvent.daysRemaining >= 0 ? `faltam ${guide.eventMatch.upcomingEvent.daysRemaining}d` : 'em andamento'}). Treinos extras fora do plano somam cansaço real no corpo — controle o ritmo e o descanso para não atrapalhar os treinos principais do evento.`
                    : 'Sessão avulsa adicionada manualmente no calendário, sem vínculo com nenhum evento específico.'}
                </p>
              </div>
            )}

            {/* Status real da sessao (quando ja concluido / parcial / alerta / perdido) */}
            {guide.statusSummary && (
              <div className={`rounded-xl border px-3 py-2.5 text-xs space-y-0.5 ${guide.statusSummary.tone}`}>
                <div className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{guide.statusSummary.title}</span>
                </div>
                <p className="leading-relaxed opacity-90">{guide.statusSummary.text}</p>
              </div>
            )}

            {/* Palavra do Treinador / Por que este treino existe */}
            <div className={`rounded-xl border p-3 space-y-1.5 ${
              guide.isRaceDay
                ? 'border-orange-300 bg-gradient-to-br from-[#111827] to-[#1E293B] text-white'
                : 'border-orange-200/80 bg-orange-50/55'
            }`}>
              <div className={`flex items-center gap-1.5 text-xs font-bold ${
                guide.isRaceDay ? 'text-[#FB923C]' : 'text-[#9A3412]'
              }`}>
                {guide.isRaceDay ? (
                  <Trophy className="w-3.5 h-3.5 text-[#F97316]" />
                ) : (
                  <Cpu className="w-3.5 h-3.5 text-[#F97316]" />
                )}
                <span>{guide.whyHeading}</span>
              </div>
              <p className={`text-xs leading-relaxed ${
                guide.isRaceDay ? 'text-slate-200' : 'text-slate-700'
              }`}>
                {guide.whyText}
              </p>
            </div>

            {/* Como executar / Estrategia */}
            {(guide.targets.length > 0 || guide.effortText) && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2">
                <div className="text-xs font-bold text-[#111827]">
                  {guide.isRaceDay
                    ? 'Estratégia do Dia de Prova'
                    : guide.isFutureOrPlanned
                      ? 'Como executar na prática'
                      : 'Parâmetros prescritos da sessão'}
                </div>
                {guide.targets.length > 0 && (
                  <ul className="space-y-1 text-xs text-slate-700">
                    {guide.targets.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#F97316] mt-1.5 shrink-0" />
                        <span className="leading-relaxed">{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {guide.effortText && (
                  <div className="pt-1.5 border-t border-slate-200/80 text-xs text-slate-600 leading-relaxed">
                    {guide.effortText}
                  </div>
                )}
              </div>
            )}

            {/* Etapas / Blocos */}
            {guide.stages.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Passo a passo da sessão
                </div>
                <div className="space-y-1.5">
                  {guide.stages.map((st, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs space-y-0.5"
                    >
                      <div className="font-semibold text-[#111827]">{st.title}</div>
                      <div className="text-slate-600 leading-relaxed">{st.desc}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Diagnostico do Planejador */}
            {guide.systemDiagnosis && (
              <div className="rounded-xl border border-cyan-200 bg-cyan-50/60 px-3 py-2 text-[11px] text-cyan-900 leading-relaxed">
                <strong className="font-semibold">Nota do planejador:</strong> {guide.systemDiagnosis}
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
