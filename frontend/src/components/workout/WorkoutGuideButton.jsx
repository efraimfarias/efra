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

const getStimulusVariants = (L) => ({
  strength: {
    category: L('Força, Estabilidade & Proteção', 'Strength, Stability & Protection', 'Fuerza, Estabilidad y Protección'),
    lines: [
      L(
        'Esse trabalho fortalece tendões, quadris e core para que suas articulações aguentem o volume das próximas semanas sem dor.',
        'This session strengthens tendons, hips, and core so your joints handle upcoming volume pain-free.',
        'Este trabajo fortalece tendones, caderas y core para que tus articulaciones soporten el volumen sin dolor.'
      ),
      L(
        'Músculos estabilizadores fortes evitam que você perca postura quando o cansaço bate no fim de um treino longo ou de uma prova.',
        'Strong stabilizer muscles prevent form breakdown when fatigue hits late in a long session or race.',
        'Músculos estabilizadores fuertes evitan perder postura cuando llega el cansancio al final de una prueba.'
      ),
      L(
        'Pense nessa sessão como seu seguro contra lesões: ela dá estrutura para você correr, pedalar ou nadar mais rápido com segurança.',
        'Think of this session as injury insurance: it builds the structure to run, ride, or swim faster safely.',
        'Piensa en esta sesión como tu seguro contra lesiones: da estructura para entrenar más rápido con seguridad.'
      ),
      L(
        'Equilibra a musculatura que mais sofre na repetição do treino e deixa cada movimento mais firme e eficiente.',
        'Balances the muscles taxed by repetitive endurance work, making every stride or stroke firmer and more efficient.',
        'Equilibra la musculatura más exigida por la repetición y vuelve cada movimiento más firme y eficiente.'
      )
    ]
  },
  multisport: {
    category: L('Transição & Ritmo Combinado', 'Transition & Combined Pacing', 'Transición y Ritmo Combinado'),
    lines: [
      L(
        'Prepara corpo e cabeça para trocar de modalidade sem estranhar a sensação de perna pesada logo após a transição.',
        'Prepares body and mind to switch sports smoothly without getting thrown off by heavy legs out of transition.',
        'Prepara cuerpo y mente para cambiar de deporte sin perder control por las piernas pesadas tras la transición.'
      ),
      L(
        'Ajuda você a encontrar seu ritmo ideal já nos primeiros minutos da segunda etapa, sem sair forte demais nem travar.',
        'Helps you lock into your target pace in the opening minutes of the next leg without going out too hot.',
        'Te ayuda a encontrar tu ritmo ideal en los primeros minutos de la segunda etapa sin salir demasiado fuerte.'
      ),
      L(
        'Simula o desafio real de provas combinadas, ensinando o corpo a manter técnica limpa mesmo já cansado.',
        'Simulates real multisport race demands, teaching your body to hold clean form under fatigue.',
        'Simula el desafío real de pruebas combinadas, enseñando al cuerpo a mantener técnica limpia aun fatigado.'
      )
    ]
  },
  sprints: {
    category: L('Ativação Neuromuscular', 'Neuromuscular Activation', 'Activación Neuromuscular'),
    lines: [
      L(
        'São acelerações bem curtas com descanso longo entre elas: quase não cansam, mas “acordam” as pernas e deixam o giro rápido e leve.',
        'Short bursts with generous recovery: minimal fatigue while waking up fast-twitch fibers and keeping turnover crisp.',
        'Son aceleraciones muy cortas con descanso amplio: casi no fatigan pero despiertan las piernas y mejoran la soltura.'
      ),
      L(
        'Funciona como um toque de velocidade sem desgaste — você melhora a coordenação e chega inteiro para o treino seguinte.',
        'Acts as a speed touch without excess strain — sharpens coordination while keeping you fresh for tomorrow.',
        'Funciona como un estímulo de velocidad sin desgaste: mejora tu coordinación y te mantiene fresco.'
      ),
      L(
        'Quebra a monotonia da rodagem contínua e mantém as fibras rápidas ligadas mesmo em semanas de maior volume.',
        'Breaks up steady aerobic mileage and keeps fast-twitch recruitment sharp even during high-volume weeks.',
        'Rompe la monotonía del rodaje continuo y mantiene activas las fibras rápidas incluso en semanas de carga.'
      ),
      L(
        'Estímulos curtos assim afinam sua resposta muscular e deixam o corpo mais solto para render melhor nos próximos dias.',
        'Brief accelerations like these fine-tune muscle snap so your legs feel livelier on key sessions ahead.',
        'Estímulos breves así afinan tu respuesta muscular y dejan el cuerpo más suelto para rendir en los próximos días.'
      )
    ]
  },
  deload: {
    category: L('Recuperação & Assimilação (Deload)', 'Recovery & Adaptation (Deload)', 'Recuperación y Asimilación (Descarga)'),
    lines: [
      L(
        'É aqui que o corpo realmente absorve tudo o que você treinou antes e fica mais forte — descansar com movimento leve faz parte da evolução.',
        'This is where your body absorbs prior training and actually gets stronger — active easy movement drives fitness gains.',
        'Aquí es donde el cuerpo asimila todo el entrenamiento previo y se vuelve más fuerte: recuperar también entrena.'
      ),
      L(
        'Um treino solto ativa a circulação, solta a musculatura pesada e limpa o cansaço sem criar novo desgaste.',
        'An easy session boosts blood flow, flushes heavy legs, and clears fatigue without adding new stress.',
        'Una sesión suave activa la circulación, suelta la musculatura pesada y limpia la fatiga sin sumar desgaste.'
      ),
      L(
        'Segurar o ritmo hoje garante que você chegue com energia de verdade para aproveitar os treinos mais importantes da próxima semana.',
        'Holding back today ensures you arrive energized to nail next week’s key workouts.',
        'Controlar el ritmo hoy garantiza llegar con energía real para aprovechar los entrenamientos clave que vienen.'
      ),
      L(
        'Treinar leve no dia certo protege sua sequência no mês inteiro: menos fadiga hoje é mais velocidade depois.',
        'Going easy on the right day protects your whole month of consistency: less fatigue today equals faster racing later.',
        'Entrenar suave el día correcto protege toda tu racha mensual: menos fatiga hoy es más velocidad mañana.'
      )
    ]
  },
  vo2: {
    category: L('Potência & Velocidade (VO₂ Máx)', 'Power & Speed (VO₂ Max)', 'Potencia y Velocidad (VO₂ Máx)'),
    lines: [
      L(
        'Esses tiros mais fortes elevam seu fôlego máximo e preparam o coração para responder rápido quando o ritmo aperta.',
        'Hard intervals expand your aerobic ceiling and train your heart to recover rapidly when pace surges.',
        'Estas series intensas elevan tu techo aeróbico y preparan el corazón para responder rápido cuando sube el ritmo.'
      ),
      L(
        'Alternar esforço alto com pausas medidas deixa você passar bons minutos em alta velocidade mantendo boa técnica.',
        'Alternating high effort with timed recovery lets you accumulate quality high-speed minutes with crisp form.',
        'Alternar esfuerzo alto con pausas medidas permite sumar minutos de alta velocidad manteniendo buena técnica.'
      ),
      L(
        'É o treino que aumenta sua reserva de fôlego para encarar subidas, retomadas de ritmo e chegadas com mais sobra.',
        'Builds top-end breathing reserve so hills, surges, and finishing kicks feel much more manageable.',
        'Aumenta tu reserva de aire para afrontar cuestas, cambios de ritmo y remates finales con mayor margen.'
      ),
      L(
        'Treina seu corpo a tolerar intensidade alta com controle, empurrando seu limite de velocidade um degrau acima.',
        'Teaches your body to handle high intensity with composure, pushing your speed ceiling up a notch.',
        'Entrena a tu cuerpo a tolerar alta intensidad con control, empujando tu límite de velocidad un escalón arriba.'
      )
    ]
  },
  threshold: {
    category: L('Limiar & Ritmo Forte Sustentado', 'Threshold & Sustained Hard Pace', 'Umbral y Ritmo Fuerte Sostenido'),
    lines: [
      L(
        'Ensina seu corpo a sustentar um ritmo forte por mais tempo antes que as pernas comecem a queimar e pedir arrego.',
        'Teaches your body to hold a strong pace longer before lactate builds up and legs tighten.',
        'Enseña a tu cuerpo a sostener un ritmo fuerte por más tiempo antes de que las piernas empiecen a quemar.'
      ),
      L(
        'Você treina bem naquela linha em que o esforço é exigente, mas ainda controlável — é o que mais dá segurança para manter ritmo firme na prova.',
        'Trains right on that demanding yet controlled edge — the biggest confidence builder for steady race pacing.',
        'Entrenas justo en esa línea exigente pero controlable: lo que más seguridad da para sostener ritmo en carrera.'
      ),
      L(
        'Blocos em limiar ou Sweet Spot dão ótimo retorno físico sem cobrar a exaustão extrema de tiros máximos.',
        'Threshold and Sweet Spot blocks deliver huge fitness returns without the extreme exhaustion of all-out sprints.',
        'Bloques en umbral o Sweet Spot dan gran retorno físico sin el agotamiento extremo de series máximas.'
      ),
      L(
        'Aumenta sua resistência ao esforço contínuo e prepara a mente para não baixar o passo nos momentos mais duros.',
        'Boosts resistance to continuous effort and sharpens mental grit when things get tough mid-race.',
        'Aumenta tu resistencia al esfuerzo continuo y prepara la mente para no bajar el ritmo en momentos duros.'
      )
    ]
  },
  torque: {
    category: L('Força Específica & Torque', 'Specific Strength & Torque', 'Fuerza Específica y Torque'),
    lines: [
      L(
        'Sustentar marchas ou subidas com cadência controlada gera força direto no movimento do esporte, sem depender só de academia.',
        'Holding controlled cadence on climbs or heavier gears builds sport-specific power right inside your movement.',
        'Sostener marchas o subidas con cadencia controlada genera fuerza específica directo en el gesto deportivo.'
      ),
      L(
        'Dá firmeza para enfrentar vento contra e aclives sem fazer o batimento cardíaco disparar logo no início.',
        'Builds composure into headwinds and climbs without letting heart rate spike too early.',
        'Da firmeza para enfrentar viento en contra y subidas sin disparar las pulsaciones demasiado pronto.'
      ),
      L(
        'Combina força muscular limpa com controle de respiração para deixar cada pedalada ou passada mais potente.',
        'Pairs clean muscular force with calm breathing so every pedal stroke or stride packs more punch.',
        'Combina fuerza muscular limpia con control respiratorio para volver más potente cada pedalada o zancada.'
      )
    ]
  },
  long: {
    category: L('Resistência para a Distância (Longão)', 'Endurance & Stamina (Long Session)', 'Resistencia y Fondo (Sesión Larga)'),
    lines: [
      L(
        'É o treino que constrói resistência real para durar até o fim — acostuma pernas, articulações e cabeça ao tempo de prova.',
        'Builds true stamina to go the distance — conditions legs, joints, and focus for race-day duration.',
        'Construye resistencia real para llegar entero al final — adapta piernas, articulaciones y mente al tiempo de carrera.'
      ),
      L(
        'Ensina seu organismo a economizar energia ao longo dos quilômetros e serve de ensaio real de hidratação e ritmo constante.',
        'Teaches energy conservation over distance while rehearsing fueling, hydration, and steady pacing.',
        'Enseña a economizar energía a lo largo de los kilómetros y sirve de ensayo real de hidratación y ritmo.'
      ),
      L(
        'Comece com controle consciente no início para sentir o corpo responder bem e conseguir sustentar até a última parte.',
        'Start with deliberate restraint early so you feel strong and finish the final stretch in control.',
        'Empieza con control consciente para sentir buena respuesta y sostener el paso hasta la última parte.'
      ),
      L(
        'Sessões contínuas mais longas criam a casca física que garante que seu ritmo não caia na metade final.',
        'Longer continuous sessions forge the durability that prevents fading in the second half.',
        'Las sesiones continuas largas forjan la base física para que tu ritmo no caiga en la segunda mitad.'
      )
    ]
  },
  tempo: {
    category: L('Ritmo Firme (Tempo / Z3)', 'Steady Tempo (Z3)', 'Ritmo Sostenido (Tempo / Z3)'),
    lines: [
      L(
        'Fica no meio do caminho entre o trote leve e a força máxima: acostuma você a rodar num passo firme e contínuo sem perder o fôlego.',
        'Sits right between easy miles and max effort: adapts your body to cruise briskly without losing control.',
        'Se sitúa entre el trote suave y el esfuerzo máximo: te acostumbra a rodar a un paso firme sin perder el aliento.'
      ),
      L(
        'Melhora sua economia de movimento em ritmo moderado-forte, deixando um ritmo exigente parecer cada vez mais natural.',
        'Improves movement economy at moderate-hard effort, making a demanding pace feel increasingly natural.',
        'Mejora tu economía de movimiento en ritmo moderado-fuerte, haciendo que el esfuerzo parezca cada vez más natural.'
      ),
      L(
        'Dá confiança para manter velocidade estável por blocos longos sem oscilar.',
        'Builds confidence to lock into steady race-like rhythm over sustained blocks without surging.',
        'Da confianza para mantener velocidad estable durante bloques largos sin altibajos.'
      )
    ]
  },
  swim: {
    category: L('Técnica & Economia na Água', 'Water Technique & Economy', 'Técnica y Economía en el Agua'),
    lines: [
      L(
        'Na piscina, deslizar bem e alinhar o corpo economiza muito mais energia do que bater braço com força.',
        'In the pool, clean glide and body alignment save far more energy than forcing every stroke.',
        'En la piscina, deslizar bien y alinear el cuerpo ahorra mucha más energía que remar con fuerza bruta.'
      ),
      L(
        'Cada série ajuda você a encaixar respiração tranquila, apoio firme na água e ritmo constante sem sobrecarga articular.',
        'Each set dials in relaxed breathing, a solid catch, and steady rhythm with zero joint impact.',
        'Cada serie ayuda a encajar respiración tranquila, buen apoyo en el agua y ritmo constante sin impacto articular.'
      ),
      L(
        'Soma excelente lastro cardiorrespiratório aliviando o impacto nas pernas para o resto da semana.',
        'Adds strong aerobic fitness while giving your legs a welcome impact break for the rest of the week.',
        'Suma gran base cardiorrespiratoria mientras alivia el impacto en tus piernas para el resto de la semana.'
      )
    ]
  },
  base: {
    category: L('Base Aeróbia & Consistência', 'Aerobic Base & Consistency', 'Base Aeróbica y Consistencia'),
    lines: [
      L(
        'Construção limpa de fôlego com desgaste baixo: fortalece seu condicionamento base e acelera sua recuperação entre dias fortes.',
        'Clean aerobic building with low strain: strengthens your engine and speeds up recovery between hard days.',
        'Construcción aeróbica limpia con bajo desgaste: fortalece tu motor y acelera la recuperación entre días fuertes.'
      ),
      L(
        'É o tijolo diário da sua evolução — quanto melhor sua base aeróbia, mais fácil fica suportar ritmo mais rápido depois.',
        'The daily building block of progress — the stronger your aerobic base, the easier faster speeds feel later.',
        'Es el ladrillo diario de tu progreso: cuanto mejor sea tu base aeróbica, más fácil soportarás ritmos rápidos.'
      ),
      L(
        'Treinos controlados assim mantêm você consistente semana após semana sem sobrecarregar tendões e joelhos.',
        'Controlled sessions like this keep your streak consistent week after week without beating up tendons or knees.',
        'Sesiones controladas así te mantienen constante semana tras semana sin sobrecargar tendones ni rodillas.'
      ),
      L(
        'Permite focar em postura, respiração calma e cadência redonda enquanto acumula volume de qualidade.',
        'Lets you dial in posture, calm breathing, and smooth cadence while logging quality volume.',
        'Permite enfocarte en postura, respiración calmada y cadencia fluida mientras sumas volumen de calidad.'
      )
    ]
  }
});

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

function buildRealProgressSummary(ev, L) {
  if (!ev) return '';
  const completed = Number(ev.completedWorkoutsCount ?? 0);
  const partial = Number(ev.partialWorkoutsCount ?? 0);
  const missed = Number(ev.missedWorkoutsCount ?? 0);
  const total = Number(ev.totalWorkoutsCount ?? 0);
  const pct = Number(ev.progressPct ?? 0);
  const execKm = Number(ev.executedTotalKm ?? 0);

  if (total <= 0) return '';
  if (completed === 0 && partial === 0) {
    return L(
      `Ainda não há treinos concluídos registrados neste plano (0/${total}) — ótimo momento para dar o primeiro passo com consistência.`,
      `No completed workouts logged in this plan yet (0/${total}) — a great time to take the first consistent step.`,
      `Aún no hay entrenamientos completados en este plan (0/${total}) — gran momento para dar el primer paso constante.`
    );
  }
  const kmBit = execKm > 0 ? L(` e ${formatKmShort(execKm)} km realizados`, ` and ${formatKmShort(execKm)} km logged`, ` y ${formatKmShort(execKm)} km realizados`) : '';
  if (pct >= 75) {
    return L(
      `Você já cumpriu ${completed} de ${total} treinos (${pct}% do ciclo${kmBit}) — consistência forte e lastro construído!`,
      `You have completed ${completed} of ${total} workouts (${pct}% of cycle${kmBit}) — strong consistency and solid fitness built!`,
      `Ya completaste ${completed} de ${total} entrenamientos (${pct}% del ciclo${kmBit}) — ¡gran constancia y base sólida!`
    );
  }
  if (missed > completed + partial && missed >= 2) {
    return L(
      `Você concluiu ${completed} de ${total} treinos até aqui${kmBit}. Sem culpa pelo que ficou para trás: o foco é seguir firme daqui para frente.`,
      `You completed ${completed} of ${total} workouts so far${kmBit}. No guilt over missed days: stay steady moving forward.`,
      `Completaste ${completed} de ${total} entrenamientos hasta aquí${kmBit}. Sin culpa por lo pasado: enfócate en seguir firme.`
    );
  }
  return L(
    `Progresso até aqui: ${completed} de ${total} treinos concluídos (${pct}%${kmBit}). Cada sessão bem feita aproxima você da meta.`,
    `Progress so far: ${completed} of ${total} workouts completed (${pct}%${kmBit}). Every solid session brings you closer to your goal.`,
    `Progreso hasta aquí: ${completed} de ${total} entrenos completados (${pct}%${kmBit}). Cada sesión te acerca a tu meta.`
  );
}

function buildRaceDayTalk(ev, title, isTodayRace, isPastRace, plannedValues, seed, L) {
  const eventName = ev?.title || title.replace(/^PROVA ALVO:\s*/i, '').trim() || L('sua prova', 'your race', 'tu carrera');
  const completed = Number(ev?.completedWorkoutsCount ?? 0);
  const partial = Number(ev?.partialWorkoutsCount ?? 0);
  const total = Number(ev?.totalWorkoutsCount ?? 0);
  const pct = Number(ev?.progressPct ?? 0);
  const execKm = Number(ev?.executedTotalKm ?? 0);
  const daysFromToday = ev?.daysRemaining;

  const doneSessions = completed + partial;
  const kmInfo = execKm > 0 ? L(` (${formatKmShort(execKm)} km acumulados)`, ` (${formatKmShort(execKm)} km logged)`, ` (${formatKmShort(execKm)} km acumulados)`) : '';

  if (isPastRace) {
    return {
      coachTitle: L('Resumo da Prova', 'Race Summary', 'Resumen de Carrera'),
      coachText:
        doneSessions > 0
          ? L(
              `Você fechou a preparação para "${eventName}" com ${completed}/${total} treinos concluídos${kmInfo}. Todo ciclo deixa aprendizado real para o próximo desafio!`,
              `You wrapped up prep for "${eventName}" with ${completed}/${total} workouts completed${kmInfo}. Every cycle leaves real strength for your next challenge!`,
              `Cerraste la preparación para "${eventName}" con ${completed}/${total} entrenos completados${kmInfo}. ¡Cada ciclo suma experiencia para el próximo reto!`
            )
          : L(
              `Data marcada para "${eventName}". Se realizou a prova, registre o resultado no card para salvar suas métricas e conquistas!`,
              `Date scheduled for "${eventName}". If you raced, log your result on the card to save your metrics and achievements!`,
              `Fecha marcada para "${eventName}". ¡Si corriste la prueba, registra el resultado para guardar tus marcas y logros!`
            )
    };
  }

  if (isTodayRace) {
    if (pct >= 70 || (total > 0 && doneSessions >= Math.ceil(total * 0.6))) {
      return {
        coachTitle: L('Palavra do Treinador — Hoje é Dia de Prova!', 'Coach Note — Race Day is Today!', 'Palabra del Entrenador — ¡Hoy es Día de Carrera!'),
        coachText: pickVariant(seed, [
          L(
            `Chegou o grande dia de "${eventName}"! Você cumpriu ${completed} de ${total} treinos${kmInfo} — o trabalho duro já está feito no seu corpo. Confie no seu lastro, segure a empolgação no primeiro trecho e aproveite o seu melhor ritmo até cruzar a chegada!`,
            `Race day for "${eventName}" has arrived! You completed ${completed} of ${total} workouts${kmInfo} — the work is already in the bank. Trust your fitness, start under control, and enjoy your best pace all the way to the finish!`,
            `¡Llegó el gran día de "${eventName}"! Cumpliste ${completed} de ${total} entrenos${kmInfo} — el trabajo ya está en tus piernas. Confía en tu base, controla la salida y disfruta hasta cruzar la meta!`
          ),
          L(
            `Hoje é dia de colher o que você plantou rumo a "${eventName}"! Com ${pct}% da preparação entregue (${completed}/${total} treinos${kmInfo}), não precisa inventar nada novo: largue controlado, encaixe a respiração e deixe sua força aparecer na segunda metade.`,
            `Today you harvest what you built toward "${eventName}"! With ${pct}% of prep done (${completed}/${total} workouts${kmInfo}), stick to the plan: start smooth, lock in your breathing, and unleash your strength in the second half.`,
            `¡Hoy cosechas lo que sembraste para "${eventName}"! Con ${pct}% de la preparación cumplida (${completed}/${total}${kmInfo}), sal controlado, regula la respiración y saca tu fuerza en la segunda mitad.`
          )
        ])
      };
    }
    if (doneSessions > 0) {
      return {
        coachTitle: L('Palavra do Treinador — Confiança na Largada!', 'Coach Note — Confidence at the Start Line!', 'Palabra del Entrenador — ¡Confianza en la Salida!'),
        coachText: L(
          `Chegou o dia de "${eventName}"! Você somou ${doneSessions} treino(s) e ${formatKmShort(execKm)} km na preparação. Hoje não é dia de se cobrar perfeição — entre leve, largue um passo abaixo do seu limite para não cansar cedo e cresça com inteligência até a chegada!`,
          `"${eventName}" is finally here! You logged ${doneSessions} workout(s) and ${formatKmShort(execKm)} km in prep. Today isn't about perfection — start easy, stay calm early, and finish smart and strong!`,
          `¡Llegó el día de "${eventName}"! Sumaste ${doneSessions} sesión(es) y ${formatKmShort(execKm)} km en tu preparación. Sal con calma un punto por debajo del límite y crece con inteligencia hasta la meta!`
        )
      };
    }
    return {
      coachTitle: L('Palavra do Treinador — Dia de Prova!', 'Coach Note — Race Day!', 'Palabra del Entrenador — ¡Día de Carrera!'),
      coachText: L(
        `Hoje é dia de viver "${eventName}"! Comece mais conservador do que a vontade pede nos primeiros minutos, mantenha o sorriso e a hidratação em dia, e deixe o ritmo fluir com segurança até a linha de chegada.`,
        `Today is all about experiencing "${eventName}"! Start slightly more conservative than adrenaline asks in the opening minutes, stay hydrated, smile, and carry your rhythm safely to the finish line.`,
        `¡Hoy toca disfrutar "${eventName}"! Empieza más conservador de lo que pide la adrenalina al inicio, cuida la hidratación y lleva tu ritmo seguro hasta la meta.`
      )
    };
  }

  const daysText = daysFromToday != null && daysFromToday > 0
    ? L(`Faltam ${daysFromToday} dias`, `${daysFromToday} days left`, `Faltan ${daysFromToday} días`)
    : L('Dia do objetivo', 'Target Race Day', 'Día del objetivo');
  if (doneSessions > 0) {
    return {
      coachTitle: `${L('Rumo a', 'Road to', 'Rumbo a')} "${eventName}" • ${daysText}`,
      coachText: L(
        `Aqui é onde todo o seu esforço vai brilhar! Até agora você já completou ${completed} de ${total} treinos${kmInfo}. Mantenha a constância semana a semana até chegar aqui — na hora da largada, a disciplina de hoje vira confiança na pista.`,
        `This is where all your hard work shines! So far you've completed ${completed} of ${total} workouts${kmInfo}. Keep your weekly consistency going — today's discipline becomes race-day confidence.`,
        `¡Aquí es donde brillará todo tu esfuerzo! Ya completaste ${completed} de ${total} entrenos${kmInfo}. Mantén la constancia semana a semana — la disciplina de hoy será tu confianza en la salida.`
      )
    };
  }
  const distText = plannedValues?.distanceKm ? ` (${plannedValues.distanceKm} km)` : '';
  return {
    coachTitle: `${L('Seu Grande Alvo', 'Your Main Goal', 'Tu Gran Objetivo')} • ${daysText}`,
    coachText: L(
      `Esta é a data do seu desafio${distText} em "${eventName}". Cada treino que você cumprir nas semanas até lá vai construir fôlego, força e segurança para você cruzar a chegada forte e inteiro. Vamos construir passo a passo!`,
      `This is the date of your challenge${distText} at "${eventName}". Every session you complete leading up to race day builds stamina, strength, and confidence to cross the finish line strong. Step by step!`,
      `Esta es la fecha de tu desafío${distText} en "${eventName}". Cada entrenamiento que cumplas construirá resistencia, fuerza y seguridad para cruzar la meta fuerte. ¡Vamos paso a paso!`
    )
  };
}

function buildEventCoherenceText(eventMatch, stimulusKey, workoutDate, seed, L) {
  if (!eventMatch?.event) return null;
  const ev = eventMatch.event;
  const title = ev.title || L('seu evento', 'your event', 'tu evento');
  const progressLine = buildRealProgressSummary(ev, L);
  const daysToEventFromWorkout = workoutDate && ev.targetDate ? diffIsoDays(workoutDate, ev.targetDate) : ev.daysRemaining;
  const phase = ev.currentPhase ? ` (${ev.currentPhase})` : '';

  let timeText = '';
  if (daysToEventFromWorkout != null && daysToEventFromWorkout < 0) {
    timeText = L(`Treino fora/após a data de "${title}".`, `Session scheduled after "${title}".`, `Sesión posterior a la fecha de "${title}".`);
  } else if (daysToEventFromWorkout != null && daysToEventFromWorkout <= 14) {
    if (stimulusKey === 'deload' || stimulusKey === 'sprints' || stimulusKey === 'base') {
      timeText = L(
        `Na reta final (${daysToEventFromWorkout}d antes de "${title}"${phase}), esse estímulo tira o peso das pernas sem perder agilidade para a prova.`,
        `In the final stretch (${daysToEventFromWorkout}d before "${title}"${phase}), this keeps your legs fresh without losing race-day snap.`,
        `En la recta final (${daysToEventFromWorkout}d antes de "${title}"${phase}), este estímulo quita pesadez sin perder chispa para la carrera.`
      );
    } else {
      timeText = L(
        `A ${daysToEventFromWorkout} dias de "${title}"${phase}, faça exatamente o prescrito sem exagerar no ritmo para chegar inteiro na largada.`,
        `${daysToEventFromWorkout} days out from "${title}"${phase}, execute strictly as prescribed without overcooking pace so you hit the start line fresh.`,
        `A ${daysToEventFromWorkout} días de "${title}"${phase}, cumple lo prescrito sin pasarte de ritmo para llegar entero a la salida.`
      );
    }
  } else if (daysToEventFromWorkout != null && daysToEventFromWorkout <= 60) {
    if (stimulusKey === 'long' || stimulusKey === 'threshold' || stimulusKey === 'tempo') {
      timeText = L(
        `A ${daysToEventFromWorkout} dias de "${title}"${phase}, esse treino constrói diretamente a resistência que você vai usar no dia da prova.`,
        `${daysToEventFromWorkout} days from "${title}"${phase}, this workout directly builds the stamina you'll rely on come race day.`,
        `A ${daysToEventFromWorkout} días de "${title}"${phase}, esta sesión construye directamente la resistencia que usarás en carrera.`
      );
    } else if (stimulusKey === 'deload') {
      timeText = L(
        `A ${daysToEventFromWorkout} dias de "${title}"${phase}, aliviar hoje impede fadiga acumulada nessa fase importante.`,
        `${daysToEventFromWorkout} days from "${title}"${phase}, easing off today prevents accumulated fatigue during this key phase.`,
        `A ${daysToEventFromWorkout} días de "${title}"${phase}, bajar carga hoy evita acumular fatiga en esta fase clave.`
      );
    } else {
      timeText = L(
        `Faltam ${daysToEventFromWorkout} dias daqui até "${title}"${phase} — treino ajustado para evoluir sem desgaste excessivo.`,
        `${daysToEventFromWorkout} days out from "${title}"${phase} — calibrated to progress fitness without excessive fatigue.`,
        `Faltan ${daysToEventFromWorkout} días hasta "${title}"${phase} — ajustado para progresar sin desgaste excesivo.`
      );
    }
  } else {
    const daysDisplay = daysToEventFromWorkout ?? ev.daysRemaining;
    const templates = [
      L(
        `Com ${daysDisplay} dias até "${title}"${phase}, o foco é construir base sólida sem pular etapas.`,
        `With ${daysDisplay} days until "${title}"${phase}, the focus is building a solid foundation without rushing steps.`,
        `Con ${daysDisplay} días hasta "${title}"${phase}, el foco es construir una base sólida sin saltar etapas.`
      ),
      L(
        `No caminho para "${title}" (${daysDisplay}d até a prova${phase}), cada semana soma preparo para os blocos mais fortes lá na frente.`,
        `On the road to "${title}" (${daysDisplay}d out${phase}), each week stacks readiness for harder blocks ahead.`,
        `Camino a "${title}" (${daysDisplay}d hasta la prueba${phase}), cada semana suma base para los bloques fuertes que vienen.`
      )
    ];
    timeText = pickVariant(seed, templates);
  }

  return progressLine ? `${timeText} ${progressLine}` : timeText;
}

function buildWorkoutDetailNote(title, stage2Desc, L) {
  const txt = `${title} ${stage2Desc}`.toLowerCase();
  if (txt.includes('simulado')) {
    return L(
      'Aproveite também para testar hidratação, nutrição e roupa exatamente como pretende usar no dia da prova.',
      'Use this session to rehearse hydration, fueling, and race gear just as planned for race day.',
      'Aprovecha para probar hidratación, nutrición y equipamiento exactamente como planeas usar en carrera.'
    );
  }
  if (txt.includes('educativo') || txt.includes('técnica') || txt.includes('pedalada')) {
    return L(
      'Capriche mais na qualidade e simetria do movimento do que na velocidade final.',
      'Prioritize clean form and smooth symmetry over raw finish speed.',
      'Prioriza la calidad y simetría del gesto técnico más que la velocidad final.'
    );
  }
  if (txt.includes('soltura')) {
    return L(
      'A regra aqui é terminar leve, sentindo que poderia fazer mais — nunca feche exausto uma soltura.',
      'The golden rule is finishing fresh feeling you could do more — never empty the tank on an easy shakeout.',
      'La regla es terminar fresco sintiendo que podrías hacer más — nunca acabes agotado una sesión regenerativa.'
    );
  }
  if (txt.includes('fartlek')) {
    return L(
      'As mudanças de ritmo ensinam seu corpo a acelerar e voltar a recuperar sem precisar parar.',
      'Pace surges teach your body to shift gears up and settle back into rhythm without stopping.',
      'Los cambios de ritmo enseñan a tu cuerpo a acelerar y recuperar en movimiento sin detenerse.'
    );
  }
  if (txt.includes('progressiv')) {
    return L(
      'Comece sob controle consciente para conseguir acelerar com naturalidade apenas no terço final.',
      'Start under conscious control so you can pick up speed naturally over the final third.',
      'Comienza con control consciente para acelerar de forma natural recién en el tercio final.'
    );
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
  const L = (pt, en, es) => (lang === 'en' ? en : lang === 'es' ? es : pt);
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
  let whyHeading = L('Por que este treino existe?', 'Why does this workout exist?', '¿Por qué existe este entrenamiento?');
  let whyText;
  let eventNote = null;

  if (isRaceDay) {
    category = L('Dia de Prova • Competição', 'Race Day • Competition', 'Día de Carrera • Competición');
    const evDate = matchedEv?.targetDate || workoutDate;
    const isTodayRace = Boolean(evDate && evDate === todayIso);
    const isPastRace = Boolean(evDate && evDate < todayIso);
    const raceTalk = buildRaceDayTalk(matchedEv, title, isTodayRace, isPastRace, plannedValues, seed, L);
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

    const stimulusMap = getStimulusVariants(L);
    const stimulus = stimulusMap[stimulusKey] || stimulusMap.base;
    category = stimulus.category;
    const baseWhy = pickVariant(seed, stimulus.lines);
    const microNote = buildWorkoutDetailNote(title, stage2Desc, L);
    whyText = microNote ? `${baseWhy} ${microNote}` : baseWhy;
    eventNote = eventMatch?.isLinked
      ? buildEventCoherenceText(eventMatch, stimulusKey, workoutDate, seed + 7, L)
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
    if (actualValues?.pace) doneBits.push(`${L('pace', 'pace', 'ritmo')} ${actualValues.pace}`);
    if (actualValues?.heartRateBpm) doneBits.push(`${L('FC média', 'avg HR', 'FC media')} ${actualValues.heartRateBpm} bpm`);
    statusSummary = {
      tone: 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/70 text-emerald-900 dark:text-emerald-200',
      title: isRaceDay ? L('Prova concluída!', 'Race completed!', '¡Carrera completada!') : L('Treino concluído!', 'Workout completed!', '¡Entrenamiento completado!'),
      text:
        doneBits.length > 0
          ? L(
              `Você entregou ${doneBits.join(' • ')}. Trabalho colocado na conta!`,
              `You logged ${doneBits.join(' • ')}. Work put in the bank!`,
              `Completaste ${doneBits.join(' • ')}. ¡Buen trabajo sumado!`
            )
          : L(
              'Sessão concluída e somada ao seu ciclo de preparação.',
              'Session completed and added to your training cycle.',
              'Sesión completada y sumada a tu ciclo de preparación.'
            )
    };
  } else if (normalizedStatus === 'OVER_ALERT') {
    statusSummary = {
      tone: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/70 text-amber-950 dark:text-amber-200',
      title: L('Atenção: acima de 120% do planejado', 'Alert: over 120% of planned load', 'Atención: más del 120% de lo planificado'),
      text: L(
        'Você entregou mais volume ou tempo do que o prescrito. Capriche na hidratação, alimentação e sono antes de forçar a próxima sessão forte.',
        'You logged more volume or time than prescribed. Focus on hydration, fueling, and sleep before your next hard session.',
        'Sumaste más volumen o tiempo del prescrito. Cuida hidratación, nutrición y descanso antes de tu próxima sesión fuerte.'
      )
    };
  } else if (normalizedStatus === 'PARTIAL') {
    statusSummary = {
      tone: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/70 text-amber-950 dark:text-amber-200',
      title: L('Sessão parcial registrada', 'Partial session logged', 'Sesión parcial registrada'),
      text: L(
        'Mesmo parcial, esse estímulo já gerou adaptação válida. Não tente “dobrar” o treino de amanhã para compensar.',
        'Even partial, this stimulus gave valid adaptation. Don’t try to double up tomorrow to compensate.',
        'Aunque parcial, este estímulo generó adaptación válida. No intentes compensar doblando el entrenamiento mañana.'
      )
    };
  } else if (normalizedStatus === 'MISSED') {
    statusSummary = {
      tone: 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/70 text-rose-900 dark:text-rose-200',
      title: L('Treino não realizado', 'Workout missed', 'Entrenamiento no realizado'),
      text: L(
        'Não tente compensar acumulando carga nos próximos dias. Siga o ciclo daqui para frente ou use Redefinir no seu Evento.',
        'Don’t cram extra load over the next days. Move forward cleanly or use Replan on your Event.',
        'No acumules carga extra para compensar. Sigue el plan desde hoy o usa Redefinir en tu Evento.'
      )
    };
  }

  const borg = parseInt(plannedValues.borgScale, 10);
  let effortText = '';
  if (!Number.isNaN(borg) && borg > 0 && !isRaceDay) {
    const hints = BORG_HINTS[safeLang];
    const bucket = borg <= 3 ? hints.easy : borg <= 5 ? hints.moderate : borg <= 7 ? hints.steady : hints.hard;
    effortText = `${L('Sensação alvo (PSE', 'Target effort (RPE', 'Esfuerzo objetivo (RPE')} ${borg}/10): ${bucket}`;
  }

  const targets = [];
  if (isRaceDay) {
    if (plannedValues.distanceKm) targets.push(`${L('Distância da prova:', 'Race distance:', 'Distancia de carrera:')} ${plannedValues.distanceKm} km`);
    if (plannedValues.pace) targets.push(`${L('Ritmo de referência:', 'Reference pace:', 'Ritmo de referencia:')} ${plannedValues.pace} (${L('comece levemente controlado', 'start slightly controlled', 'empieza controlado')})`);
    if (isCycling && plannedValues.powerWatts) {
      targets.push(
        L(
          `Potência alvo de prova: ~${plannedValues.powerWatts}W — evite queimar watts demais nas primeiras subidas`,
          `Target race power: ~${plannedValues.powerWatts}W — avoid burning matches on early climbs`,
          `Potencia objetivo de carrera: ~${plannedValues.powerWatts}W — evita quemar vatios de más al inicio`
        )
      );
    }
    targets.push(L('Não teste nada novo no dia (tênis, equipamento, gel ou café da manhã já testados nos treinos).', 'Nothing new on race day (shoes, gear, gels, and breakfast already tested in training).', 'Nada nuevo el día de carrera (zapatillas, geles y desayuno ya probados).'));
    targets.push(L('Divida o percurso na cabeça em blocos curtos e hidrate desde os primeiros postos.', 'Break the course down into short checkpoints and hydrate from the early aid stations.', 'Divide el recorrido mentalmente en tramos cortos e hidrátate desde los primeros puestos.'));
  } else {
    const hasSprints =
      combined.includes('sprint') ||
      combined.includes('retas') ||
      combined.includes('acelera') ||
      combined.includes('neuromuscular');
    if (plannedValues.distanceKm) targets.push(`${L('Meta de distância:', 'Distance target:', 'Meta de distancia:')} ${plannedValues.distanceKm} km`);
    if (plannedValues.durationMinutes) targets.push(`${L('Duração estimada:', 'Estimated duration:', 'Duración estimada:')} ${plannedValues.durationMinutes} min`);
    if (isCycling && plannedValues.powerWatts) {
      const ftpNote = plannedValues.ftpPercent ? ` (${plannedValues.ftpPercent}% FTP)` : '';
      if (hasSprints) {
        targets.push(
          L(
            `Base contínua em ~${plannedValues.powerWatts}W${ftpNote}; nos sprints curtos, acelere livremente sem segurar em ${plannedValues.powerWatts}W`,
            `Steady base ~${plannedValues.powerWatts}W${ftpNote}; during short sprints, accelerate freely above ${plannedValues.powerWatts}W`,
            `Base continua ~${plannedValues.powerWatts}W${ftpNote}; en los sprints cortos acelera libremente sin frenar en ${plannedValues.powerWatts}W`
          )
        );
      } else {
        targets.push(`${L('Potência média alvo:', 'Target avg power:', 'Potencia media objetivo:')} ${plannedValues.powerWatts}W${ftpNote}`);
      }
    } else if (plannedValues.pace) {
      targets.push(`${L('Ritmo de referência:', 'Reference pace:', 'Ritmo de referencia:')} ${plannedValues.pace}`);
    }
    if (plannedValues.heartRateZone) {
      const bpmText = plannedValues.heartRateBpm ? ` (~${plannedValues.heartRateBpm} bpm)` : '';
      targets.push(`${L('Zona cardíaca:', 'Heart rate zone:', 'Zona cardíaca:')} ${plannedValues.heartRateZone}${bpmText}`);
    }
    if (plannedValues.cadence) {
      targets.push(`${L('Cadência base:', 'Target cadence:', 'Cadencia base:')} ${plannedValues.cadence} ${isCycling ? 'rpm' : 'spm'}`);
    }
  }

  const stages = [];
  if (!isStrength && !isMulti) {
    if (stage1Desc) stages.push({ title: stage1Title || L('Etapa 1', 'Stage 1', 'Etapa 1'), desc: stage1Desc });
    if (stage2Desc) stages.push({ title: stage2Title || L('Etapa 2', 'Stage 2', 'Etapa 2'), desc: stage2Desc });
    if (stage3Desc) stages.push({ title: stage3Title || L('Etapa 3', 'Stage 3', 'Etapa 3'), desc: stage3Desc });
  } else if (isStrength && Array.isArray(strengthBlocks) && strengthBlocks.length > 0) {
    strengthBlocks.slice(0, 5).forEach((b, idx) => {
      const name = b.exerciseName || b.blockName || `${L('Bloco', 'Block', 'Bloque')} ${idx + 1}`;
      const detail = `${b.sets || '-'}×${b.reps || '-'}${b.loadKg && b.loadKg !== '0' ? ` • ${b.loadKg} kg` : ''}`;
      stages.push({ title: b.blockName || `${L('Bloco', 'Block', 'Bloque')} ${idx + 1}`, desc: `${name} (${detail})` });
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
  const { lang, L } = useI18n();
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
          title={L('Explicação: por que este treino existe e como executar', 'Explanation: why this workout exists and how to run it', 'Explicación: por qué existe este entreno y cómo hacerlo')}
          aria-label={L('Explicação do treino', 'Workout guide', 'Guía del entrenamiento')}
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
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-50 dark:bg-orange-500/15 hover:bg-orange-100 dark:hover:bg-orange-500/25 border border-orange-200 dark:border-orange-500/40 text-[#EA580C] dark:text-orange-300 text-[11px] font-sans font-semibold transition active:scale-95 cursor-pointer select-none"
          title={L('Explicação: por que este treino existe e como executar', 'Explanation: why this workout exists and how to run it', 'Explicación: por qué existe este entreno y cómo hacerlo')}
        >
          <Info className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
          <span>{L('Entender treino', 'Workout guide', 'Entender entreno')}</span>
        </button>
      )}

      {open && typeof document !== 'undefined' && createPortal(
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[120] bg-slate-900/50 dark:bg-black/70 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label={L('Explicação do Treino', 'Workout Explanation', 'Explicación del Entrenamiento')}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg bg-white dark:bg-[#111827] rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-4 sm:p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5 font-sans max-h-[88dvh] overflow-y-auto space-y-3"
          >
            <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-slate-700 mx-auto sm:hidden" />

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  guide.isRaceDay ? 'bg-gradient-to-br from-[#F97316] to-[#EA580C]' : 'bg-[#111827] dark:bg-[#1E293B]'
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
                      ? 'bg-[#111827] dark:bg-[#1E293B] text-[#FB923C]'
                      : 'text-[#EA580C] dark:text-orange-300 bg-orange-50 dark:bg-orange-500/15'
                  }`}>
                    {guide.category}
                  </span>
                  <h3 className="text-base font-bold font-['Outfit'] text-[#111827] dark:text-white leading-snug">
                    {title || schema?.label || L('Explicação do Treino', 'Workout Guide', 'Guía del Entrenamiento')}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={L('Fechar', 'Close', 'Cerrar')}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center shrink-0 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Evento em Andamento (somente se vinculado) OU aviso de Treino Avulso fora da planilha */}
            {!guide.isRaceDay && guide.eventMatch?.isLinked && guide.eventMatch?.event && guide.eventNote && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#111827] dark:bg-[#1E293B] text-white p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#FB923C] truncate">
                    <Trophy className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{guide.eventMatch.event.title}</span>
                  </span>
                  {guide.eventMatch.event.daysRemaining != null && guide.eventMatch.event.daysRemaining >= 0 && (
                    <span className="shrink-0 text-[10px] font-semibold tabular-nums px-2 py-0.5 rounded-full bg-white/10 text-slate-200">
                      {guide.eventMatch.event.daysRemaining === 0
                        ? L('Hoje!', 'Today!', '¡Hoy!')
                        : L(`Faltam ${guide.eventMatch.event.daysRemaining}d`, `${guide.eventMatch.event.daysRemaining}d left`, `Faltan ${guide.eventMatch.event.daysRemaining}d`)}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{guide.eventNote}</p>
              </div>
            )}

            {!guide.isRaceDay && guide.isStandalone && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/40 px-3 py-2.5 text-xs space-y-1 text-amber-950 dark:text-amber-200">
                <div className="font-bold flex items-center justify-between gap-2">
                  <span>{L('Treino avulso • Fora da planilha', 'Standalone workout • Off-plan', 'Entreno libre • Fuera del plan')}</span>
                  {guide.eventMatch?.upcomingEvent && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 shrink-0">
                      {L('Evento ativo:', 'Active event:', 'Evento activo:')} {guide.eventMatch.upcomingEvent.title}
                    </span>
                  )}
                </div>
                <p className="leading-relaxed text-amber-900/90 dark:text-amber-200/90">
                  {guide.eventMatch?.upcomingEvent
                    ? L(
                        `Esta sessão não pertence a "${guide.eventMatch.upcomingEvent.title}" (${guide.eventMatch.upcomingEvent.daysRemaining != null && guide.eventMatch.upcomingEvent.daysRemaining >= 0 ? `faltam ${guide.eventMatch.upcomingEvent.daysRemaining}d` : 'em andamento'}). Treinos extras fora do plano somam cansaço real no corpo — controle o ritmo e o descanso para não atrapalhar os treinos principais do evento.`,
                        `This session is not part of "${guide.eventMatch.upcomingEvent.title}" (${guide.eventMatch.upcomingEvent.daysRemaining != null && guide.eventMatch.upcomingEvent.daysRemaining >= 0 ? `${guide.eventMatch.upcomingEvent.daysRemaining}d left` : 'active'}). Extra workouts outside the plan add real fatigue — pace yourself and protect recovery for key sessions.`,
                        `Esta sesión no pertenece a "${guide.eventMatch.upcomingEvent.title}" (${guide.eventMatch.upcomingEvent.daysRemaining != null && guide.eventMatch.upcomingEvent.daysRemaining >= 0 ? `faltan ${guide.eventMatch.upcomingEvent.daysRemaining}d` : 'en curso'}). Los entrenos extra suman fatiga real — regula el ritmo para no perjudicar las sesiones clave.`
                      )
                    : L(
                        'Sessão avulsa adicionada manualmente no calendário, sem vínculo com nenhum evento específico.',
                        'Standalone session added manually to the calendar, unlinked from any target event.',
                        'Sesión libre agregada manualmente al calendario, sin vínculo con ningún evento.'
                      )}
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

            {/* Palavra do Treinador / Por que este treino existe (oculto para treino avulso) */}
            {!guide.isStandalone && (
              <div className={`rounded-xl border p-3 space-y-1.5 ${
                guide.isRaceDay
                  ? 'border-orange-300 dark:border-orange-500/40 bg-gradient-to-br from-[#111827] to-[#1E293B] text-white'
                  : 'border-orange-200/80 dark:border-orange-500/35 bg-orange-50/55 dark:bg-orange-950/35'
              }`}>
                <div className={`flex items-center gap-1.5 text-xs font-bold ${
                  guide.isRaceDay ? 'text-[#FB923C]' : 'text-[#9A3412] dark:text-orange-300'
                }`}>
                  {guide.isRaceDay ? (
                    <Trophy className="w-3.5 h-3.5 text-[#F97316]" />
                  ) : (
                    <Cpu className="w-3.5 h-3.5 text-[#F97316]" />
                  )}
                  <span>{guide.whyHeading}</span>
                </div>
                <p className={`text-xs leading-relaxed ${
                  guide.isRaceDay ? 'text-slate-200' : 'text-slate-700 dark:text-slate-200'
                }`}>
                  {guide.whyText}
                </p>
              </div>
            )}

            {/* Como executar / Estrategia */}
            {(guide.targets.length > 0 || guide.effortText) && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-[#1E293B] p-3 space-y-2">
                <div className="text-xs font-bold text-[#111827] dark:text-white">
                  {guide.isRaceDay
                    ? L('Estratégia do Dia de Prova', 'Race Day Strategy', 'Estrategia del Día de Carrera')
                    : guide.isStandalone
                      ? L('Parâmetros da sessão', 'Session parameters', 'Parámetros de la sesión')
                      : guide.isFutureOrPlanned
                        ? L('Como executar na prática', 'How to execute it', 'Cómo ejecutarlo')
                        : L('Parâmetros prescritos da sessão', 'Prescribed session targets', 'Parámetros prescritos')}
                </div>
                {guide.targets.length > 0 && (
                  <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-200">
                    {guide.targets.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#F97316] mt-1.5 shrink-0" />
                        <span className="leading-relaxed">{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {guide.effortText && (
                  <div className="pt-1.5 border-t border-slate-200/80 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {guide.effortText}
                  </div>
                )}
              </div>
            )}

            {/* Etapas / Blocos */}
            {guide.stages.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {L('Passo a passo da sessão', 'Session step-by-step', 'Paso a paso de la sesión')}
                </div>
                <div className="space-y-1.5">
                  {guide.stages.map((st, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-[#1E293B] px-3 py-2 text-xs space-y-0.5"
                    >
                      <div className="font-semibold text-[#111827] dark:text-white">{st.title}</div>
                      <div className="text-slate-600 dark:text-slate-300 leading-relaxed">{st.desc}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Diagnostico do Planejador */}
            {guide.systemDiagnosis && (
              <div className="rounded-xl border border-cyan-200 dark:border-cyan-800/70 bg-cyan-50/60 dark:bg-cyan-950/40 px-3 py-2 text-[11px] text-cyan-900 dark:text-cyan-200 leading-relaxed">
                <strong className="font-semibold">{L('Nota do planejador:', 'Planner note:', 'Nota del planificador:')}</strong> {guide.systemDiagnosis}
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
