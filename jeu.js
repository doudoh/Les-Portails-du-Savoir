'use strict';
const pdfThemes = window.THEMES;
const themes = pdfThemes.map((theme, index) => ({
  ...theme,
  questions: [...theme.questions, ...window.BONUS_QUESTIONS[index]]
}));
const letters = 'ABCDE';
const qcmSource = 'https://github.com/Wahiba275/QCM_Pedagogie/blob/main/index.html';
const correctOptions = question => question.correct ?? [letters.indexOf(question.answer)];
const app = document.querySelector('#app');
const status = document.querySelector('#status');
const slot = 'les-portails-du-savoir-v1';
const maxHearts = 3;
const wave = 5;
const growthMilestone = 25;
const companions = ['Astri, l’axolotl étoilé', 'Nimbo, le hibou des nuages', 'Mousse, la tortue de cristal'];
const stages = ['Bébé', 'Enfant', 'Adolescent', 'Adulte', 'Adulte'];
const powers = ['Flammes étoilées', 'Rafale de nuages', 'Éclats de cristal'];
const powerEffects = ['fire', 'wind', 'crystal'];
let storageIssue = false;
let state = { hearts: maxHearts, streak: 0, answers: {} };
try {
  const saved = JSON.parse(localStorage.getItem(slot));
  if (saved?.answers && Number.isInteger(saved.hearts) && Number.isInteger(saved.streak)) state = saved;
} catch { storageIssue = true; }
// The former bonus portals used separate keys. Move their answers to the
// appended question positions, leaving all existing PDF question indices intact.
if (!state.earned) {
  state.earned = {};
  for (const [index, theme] of pdfThemes.entries()) {
    const offset = theme.questions.length;
    const oldBonusIndex = index + pdfThemes.length;
    const original = state.answers[index] ?? {};
    if (theme.questions.every((_, i) => i in original)) state.earned[index] = true;
    const oldBonus = state.answers[oldBonusIndex];
    if (oldBonus) {
      state.answers[index] = original;
      for (const [key, result] of Object.entries(oldBonus)) {
        const question = Number(key);
        if (Number.isInteger(question) && question >= 0 && question < window.BONUS_QUESTIONS[index].length)
          original[offset + question] = result;
      }
      delete state.answers[oldBonusIndex];
    }
    if (state.restartTheme === oldBonusIndex) {
      state.restartAge = Math.min(3, Math.floor((before + 1) * 4 / themes[index].questions.length));
      state.restartTheme = index;
      state.restartQuestion += offset;
    }
  }
  save();
}
let game = null;
const log = index => state.answers[index] ?? {};
const answered = index => Object.keys(log(index)).length;
const complete = index => answered(index) === themes[index].questions.length;
const total = themes.reduce((sum, theme) => sum + theme.questions.length, 0);
const completed = () => themes.reduce((sum, _, index) => sum + Number(complete(index)), 0);
const level = index => themes.reduce((sum, _, i) => sum + Number(i % companions.length === index && state.earned[i] === true), 0);
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dialogue = {
  ready: ['Je suis avec toi.', 'Lis bien les choix.', 'Prends le temps de réfléchir.', 'On avance ensemble.', 'Quelle réponse te paraît la plus juste ?', 'Encore un pas dans ce portail.'],
  happy: ['Bien vu !', 'Tu tiens le bon raisonnement !', 'Bravo, je savais que tu pouvais y arriver !', 'Une bonne réponse de plus !', 'Tu avances bien !', 'Ça, c’est réussi !'],
  oops: ['Regarde pourquoi l’autre choix convient.', 'Oh… On retient la bonne réponse pour la suite.', 'Cette fois, on s’est trompés. Je reste avec toi.', 'Un petit faux pas. Lis la bonne réponse avant de continuer.', 'Ce choix ne convenait pas. On reprend calmement.', 'Oups… La correction peut nous aider au prochain essai.']
};
// Eye centers and eyelid sizes on the 158 × 155 sprite guide.
const eyelids = [
  [[54,54,95,59,16,19],[53,47,84,53,14,16],[51,46,84,50,14,16],[50,47,85,51,15,17]],
  [[67,56,101,56,21,23],[67,53,101,53,21,23],[69,56,102,56,21,23],[69,53,101,53,21,23]],
  [[17,64,49,68,13,16],[21,68,47,68,13,15],[21,64,46,65,14,16],[20,67,45,67,14,16]]
];
function blink(index, rank) {
  const [leftX, leftY, rightX, rightY, width, height] = eyelids[index][rank];
  return [[leftX, leftY], [rightX, rightY]].map(([x,y]) =>
    `<i class="eyelid" aria-hidden="true" style="left:${x / 1.58}%;top:${y / 1.55}%;width:${width / 1.58}%;height:${height / 1.55}%"></i>`).join('');
}
function fullBody(index, expression = 'happy', rank = level(index), changingAge = false) {
  const power = level(index) > 0 && expression === 'happy';
  const particles = power ? `<span class="magic magic-${powerEffects[index]}" aria-hidden="true"><i></i><i></i><i></i></span>` : '';
  const age = Math.min(rank, 3);
  const asset = `tenue-${index}-${age}${expression === 'oops' ? '-oops' : ''}.webp`;
  const transition = changingAge ? `<span class="age-transition" aria-hidden="true"><img src="tenue-${index}-${age-1}.webp" alt="" draggable="false"><i></i><em></em><em></em><em></em></span>` : '';
  return `<span class="full-body rank-${rank}${level(index) === 4 ? ' power-master' : ''}" data-expression="${expression}" ${changingAge ? 'data-changing-age="true"' : ''} data-companion="${index}"><span class="companion-art"><img src="${asset}" alt="" draggable="false">${expression === 'ready' ? blink(index, age) : ''}</span><span class="sprite-effect" aria-hidden="true">✦</span>${particles}${transition}</span>`;
}
function companionSpeech(mood, result, questionIndex, themeIndex, rank) {
  if (mood === 'oops' && rank === 3) return 'Grr… Ce piège m’énerve. Regardons la correction.';
  if (mood === 'oops' && rank === 2) return 'Pff… Cette question était piégeuse. Voyons pourquoi.';

  if (result?.newAge) return `Nouvelle tenue ! Je suis au stade ${result.newAge.toLowerCase()}.`;
  if (result?.growth) return result.ok
    ? 'Vingt-cinq questions ! Regarde, j’ai grandi !'
    : 'On a franchi les 25 questions. Regarde la correction avant de reprendre.';
  if (result?.restored) return 'Cinq bonnes réponses d’affilée ! On récupère un cœur.';
  const lines = dialogue[mood];
  return lines[(questionIndex + themeIndex * 2) % lines.length];
}
const normalizeNotion = text => text.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
const studyMemos = new Map(Object.entries({
  'Planification métacognitive': 'Avant d’agir → je prévois les étapes et les points à vérifier.',
  'Surveillance métacognitive': 'Pendant l’action → je repère les écarts.',
  'Régulation stratégique': 'Si ma stratégie ne marche pas → je la change et je vérifie l’effet.',
  'Évaluation métacognitive': 'Après l’action → je vérifie si ma méthode a fonctionné.',
  'Transfert métacognitif': 'Nouvelle situation → je réutilise une stratégie de contrôle déjà apprise.',
  'Autorégulation de l’effort': 'Je répartis mon effort pour garder de l’énergie aux étapes essentielles.',
  'Réflexion dans l’action': 'Dans l’action → j’ajuste pendant la séance.',
  'Réflexion sur l’action': 'Sur l’action → je reviens sur mes choix après la séance.',
  'Hypothèse pédagogique': 'Hypothèse → je suppose. Expérimentation → je teste. Suivi → je vérifie.',
  'Observation par un pair': 'Un collègue observe un point précis. Dans l’analyse entre pairs, on réfléchit ensemble.',
  'Incident critique': 'Un événement révélateur peut être une difficulté ou une réussite.',
  'Tâche intégratrice': 'J’utilise plusieurs acquis dans une même réalisation.',
  'Apprentissage expérientiel': 'J’essaie → j’analyse → j’en tire une règle → je la teste.',
  'Clôture et projection': 'Je consolide l’acquis et je repère où le réutiliser.',
  'Point de contrôle formatif': 'Je vérifie une étape et j’ajuste avant de poursuivre.',
  'Alternance déductive': 'Déductive → règle puis cas. Inductive → cas puis règle.',
  'Alternance inductive': 'Inductive → cas puis règle. Déductive → règle puis cas.',
  'Neutralité non indifférente': 'Je laisse place au désaccord et je fais respecter le cadre.',
  'Consentement à l’image': 'Si l’usage ou le public change, je vérifie que l’accord le couvre.',
  'Usage responsable des outils numériques': 'Je choisis un outil adapté, je protège les données et je vérifie le résultat.',
  'Transparence des critères': 'J’annonce les critères avant l’épreuve.',
  'Impartialité d’évaluation': 'J’applique les mêmes critères pertinents à chacun.',
  'Intégrité des résultats': 'Je rapporte fidèlement ce qui a été observé.'
}).map(([notion, memo]) => [normalizeNotion(notion), memo]));
const definitions = pdfThemes.map(theme => new Map(theme.questions.flatMap(question => {
  const notion = question.prompt.match(/notion\s*«([^»]+)»/i)?.[1];
  return notion && /définit/i.test(question.prompt)
    ? [[normalizeNotion(notion), question.options[correctOptions(question)[0]]]] : [];
})));
const authorNames = [
  ['Flavell', 'John Flavell'], ['Bandura', 'Albert Bandura'], ['Piaget', 'Jean Piaget'],
  ['Knowles', 'Malcolm Knowles'], ['Rogers', 'Carl Rogers'], ['Freire', 'Paulo Freire'],
  ['Tardif', 'Jacques Tardif'], ['Le Boterf', 'Guy Le Boterf'], ['Mager', 'Robert F. Mager'],
  ['Biggs', 'John Biggs'], ['Skinner', 'B. F. Skinner'], ['Sweller', 'John Sweller'],
  ['Rosenshine', 'Barak Rosenshine'], ['Socrate', 'Socrate'], ['Vermersch', 'Pierre Vermersch'],
  ['Bloom', 'Benjamin Bloom'], ['Hattie', 'John Hattie'], ['Timperley', 'Helen Timperley'],
  ['Kirkpatrick', 'Donald Kirkpatrick'], ['Baldwin', 'Timothy Baldwin'], ['Ford', 'J. Kevin Ford'],
  ['Dewey', 'John Dewey'], ['Ausubel', 'David Ausubel'], ['Lave', 'Jean Lave'], ['Wenger', 'Étienne Wenger'],
  ['Tomlinson', 'Carol Ann Tomlinson'], ['Meirieu', 'Philippe Meirieu'], ['Gardner', 'Howard Gardner'],
  ['Bachelard', 'Gaston Bachelard'], ['Freinet', 'Célestin Freinet'], ['Montessori', 'Maria Montessori'],
  ['Schön', 'Donald Schön'], ['Argyris', 'Chris Argyris'], ['Perrenoud', 'Philippe Perrenoud'],
  ['Kolb', 'David Kolb'], ['Vygotski', 'Lev Vygotski'], ['Bruner', 'Jerome Bruner'],
  ['Gagné', 'Robert Gagné'], ['Merrill', 'M. David Merrill'], ['Barrows', 'Howard Barrows']
];
const authorByNotion = new Map(Object.entries({
  'Alignement constructif': 'John Biggs',
  'Réflexion dans l’action': 'Donald Schön',
  'Réflexion sur l’action': 'Donald Schön',
  'Apprentissage expérientiel': 'David Kolb',
  'Entretien d’explicitation': 'Pierre Vermersch',
  'Conception universelle des apprentissages': 'CAST (organisme)'
}).map(([notion, author]) => [normalizeNotion(notion), author]));
function authorsFor(question, text, notion, answerNotion) {
  const confirmedText = ` ${normalizeNotion([question.prompt, text, ...correctOptions(question).map(i => question.options[i])].join(' '))} `;
  const named = authorNames.filter(([key]) => confirmedText.includes(` ${normalizeNotion(key)} `)).map(([, name]) => name);
  const reference = authorByNotion.get(notion) ?? authorByNotion.get(answerNotion);
  return [...new Set([...named, ...(reference ? [reference] : [])])];
}
function correction(index, questionIndex) {
  const entry = window.EXPLANATIONS?.[index]?.[questionIndex + 1];
  const question = themes[index]?.questions[questionIndex];
  if (!question) return '';
  const text = question.explanation ?? entry?.text;
  if (!text) return '<p class="explanation">Le corrigé indique la bonne réponse.</p>';
  const notionMatch = question.prompt.match(/«([^»]+)»/);
  const answer = question.options[correctOptions(question)[0]];
  const notion = normalizeNotion(notionMatch?.[1] ?? '');
  const answerNotion = normalizeNotion(answer);
  const principle = text.match(/Principe\s*:\s*(.+?)(?=\s*À éviter\s*:|$)/i)?.[1];
  const definition = definitions[index].get(notion) ?? definitions[index].get(answerNotion);
  const keyIdea = studyMemos.get(notion) ?? studyMemos.get(answerNotion) ?? principle ?? definition
    ?? text.replace(/^La notion vise à /i, '').match(/^.+?(?:[.!?](?=\s|$)|$)/)?.[0] ?? text;
  const authors = authorsFor(question, text, notion, answerNotion);
  const authorLine = authors.length ? `<p class="study-author"><b>Repère auteur</b> · ${escape(authors.join(", "))}</p>` : '';
  const memo = keyIdea.charAt(0).toUpperCase() + keyIdea.slice(1);
  const source = question.explanation ? 'D’après le corrigé du QCM Pédagogie'
    : entry.kind === 'notion' ? 'Notion expliquée dans le corrigé' : entry.kind === 'complement' ? 'Explication complémentaire' : 'D’après le corrigé';
  return `<div class="explanation"><b>Pourquoi ?</b><p>${escape(text)}</p></div><div class="study-memo"><b>Mémo</b><p>${escape(memo)}</p></div>${authorLine}<small class="correction-source">${source}</small>`;
}
function save() {
  try { localStorage.setItem(slot, JSON.stringify(state)); } catch { storageIssue = true; }
}
function hud() {
  const full = '♥'.repeat(state.hearts) + '♡'.repeat(maxHearts - state.hearts);
  status.innerHTML = `<span class="hearts" aria-label="${state.hearts} cœurs sur ${maxHearts}">${full}</span><span class="streak">Série ${state.streak}/${wave}</span>`;
}
function showHome() {
  if (state.hearts === 0) return showGameOver();
  game = null;
  hud();
  const tiles = themes.map((theme, i) => {
    const count = answered(i);
    const length = theme.questions.length;
    return `<button class="theme ${complete(i) ? 'done' : ''}" data-theme="${i}"><span class="token">${i+1}</span><span style="flex:1"><b>${escape(theme.title)}</b><small>${count}/${length} questions${complete(i) ? ' · Terminé' : ''}</small><span class="rail" aria-hidden="true"><span style="width:${100*count/length}%"></span></span></span></button>`;
  }).join('');
  app.innerHTML = `<section class="hero"><div><h1>Les Portails<br>du Savoir</h1><p>Explore la bibliothèque et fais évoluer tes compagnons en terminant les thèmes de ton examen.</p><p class="meta">${completed()}/${themes.length} portails terminés · ${total} questions</p></div></section>
    <div class="section-title"><h2>Carte des thèmes</h2></div><div class="grid">${tiles}</div>
    <div class="section-title"><h2>Examen blanc</h2></div>
    <button class="theme exam-tile" id="mock-exam"><span class="token" aria-hidden="true">✦</span><span><b>100 questions mélangées</b><small>12 sujets · Barème négatif</small></span></button>
    <div class="section-title"><h2>Tes compagnons</h2></div><div class="companions">${companions.map((name, i) => `<div class="companion">${fullBody(i)}<b>${name}</b>${stages[level(i)]} · ${level(i)}/4 portails${level(i) ? ` · ${powers[i]}` : ''}</div>`).join('')}</div>
    <details class="info"><summary>Règles de l’aventure</summary><p>Tu commences avec trois cœurs. Une erreur coûte un cœur et remet la série à zéro. Cinq bonnes réponses consécutives rendent un cœur, jusqu’à trois. À zéro cœur, tu recommences le thème en cours. Les thèmes terminés et leurs évolutions sont conservés.</p><p>Un portail se termine quand tu réponds à toutes ses questions. Dans chaque portail, ton compagnon commence bébé, devient enfant à 25 %, adolescent à 50 %, puis adulte à 75 %. Terminer son premier portail débloque son pouvoir pour ses prochaines bonnes réponses. Son quatrième portail renforce ce pouvoir. Les erreurs peuvent être rejouées séparément.</p><p>La progression est sauvegardée dans ce navigateur.</p></details>
    ${storageIssue ? '<p class="toast">Le navigateur ne permet pas de sauvegarder la progression.</p>' : ''}`;
  app.querySelector('#mock-exam').onclick = showMockExam;
  app.querySelectorAll('[data-theme]').forEach(button => button.onclick = () => start(Number(button.dataset.theme)));
}
function showGameOver() {
  game = null;
  hud();
  const lastCorrection = state.lastAnswer ? `<p>Réponse du corrigé : <strong>${escape(state.lastAnswer)}</strong>.</p>` : '';
  const friend = Number.isInteger(state.restartTheme) ? state.restartTheme % companions.length : 0;
  app.innerHTML = `<section class="card book celebrate oops"><h1>Game Over</h1>
    ${fullBody(friend, 'oops', state.restartAge ?? level(friend))}
    <p>${state.restartMode === 'review'
      ? 'Reprends le rattrapage. Les portails terminés et leurs évolutions sont conservés.'
      : 'Reprends au début de ce thème. Les autres portails et leurs évolutions sont conservés.'}</p>${lastCorrection}${correction(state.restartTheme, state.restartQuestion)}
    <button id="restart" class="primary">Recommencer avec 3 cœurs</button></section>`;
  const restart = app.querySelector('#restart');
  restart.onclick = () => {
    const {restartTheme, restartMode} = state;
    state = {hearts: maxHearts, streak: 0, answers: state.answers, earned: state.earned};
    save();
    if (Number.isInteger(restartTheme) && themes[restartTheme]) {
      start(restartTheme, restartMode === 'review' ? 'review' : 'normal');
      app.querySelector('[data-letter], #return')?.focus();
    } else {
      showHome();
      app.querySelector('[data-theme]').focus();
    }
  };
  restart.focus({preventScroll:true});
  window.scrollTo(0,0);
}
function start(index, mode = 'normal') {
  const qs = themes[index].questions;
  const target = mode === 'review'
    ? qs.map((_, i) => i).filter(i => log(index)[i] === false)
    : qs.map((_, i) => i).filter(i => !(i in log(index)));
  game = {index, mode, target, position: 0, result: null, selected: new Set()};
  showQuestion();
  window.scrollTo(0,0);
}
function choiceOrder(question) {
  const order = question.options.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (order.every((value, index) => value === index)) order.push(order.shift());
  return order;
}
function showQuestion() {
  hud();
  const {index, mode, target, position, result} = game;
  const theme = themes[index];
  const id = target[position];
  if (id === undefined) return showEnd(false);
  const question = theme.questions[id];
  game.order ??= choiceOrder(question);
  const answers = game.order.map(i => question.options[i]);
  const correct = correctOptions(question);
  const multiple = correct.length > 1;
  const correctLetters = game.order.flatMap((option, i) => correct.includes(option) ? [letters[i]] : []);
  const progress = answered(index);
  const friend = index % companions.length;
  const character = companions[friend].split(',')[0];
  const grown = progress >= growthMilestone;
  const rank = Math.floor(progress * 4 / theme.questions.length);
  const mood = result ? (result.ok ? 'happy' : 'oops') : 'ready';
  const speech = companionSpeech(mood, result, id, index, Math.min(rank, 3));
  const nextLabel = position + 1 === target.length ? 'Voir le bilan' : 'Question suivante';
  app.innerHTML = `<section class="play"><div class="bar"><button class="plain" data-home>Carte des thèmes</button><span>${mode === 'review' ? 'Rattrapage' : `Portail ${index+1}`} · ${progress}/${theme.questions.length}</span></div>
    <h1>${escape(theme.title)}</h1><div class="rail" aria-label="${progress} questions terminées"><span style="width:${100*progress/theme.questions.length}%"></span></div>
    <article class="card"><div class="quiz-friend ${mood} ${(result?.newAge || result?.growth) && result.ok ? 'growth' : ''} ${grown ? 'grown' : ''}">
      ${fullBody(friend, mood, rank, Boolean(result?.newAge))}
      <div class="speech" aria-live="polite"><b>${character} · ${stages[rank]}</b><span id="speech">${result?.ok && level(friend) ? `${powers[friend]} ! ` : ''}${speech}</span></div>
    </div>
    <h2 class="question-number">Question ${id+1}</h2><p class="question-text">${escape(question.prompt)}</p>
    ${multiple ? '<p>Plusieurs réponses sont attendues. Sélectionne-les, puis valide.</p>' : ''}
    <div class="answer-list" aria-label="${multiple ? 'Choisir les réponses' : 'Choisir une réponse'}">${answers.map((answer, index) => {
      const letter = letters[index];
      const tone = result && correctLetters.includes(letter) ? 'correct' : result?.selected.includes(letter) ? 'wrong' : '';
      const pressed = multiple ? `aria-pressed="${game.selected.has(letter)}"` : '';
      return `<button data-letter="${letter}" data-source="${letters[game.order[index]]}" ${pressed} ${result ? 'disabled' : ''} class="${tone}"><span class="choice-letter" aria-hidden="true">${letter}</span><span>${escape(answer)}</span></button>`;
    }).join('')}</div>
    ${multiple && !result ? '<div class="actions"><button id="validate" class="primary" disabled>Valider ma sélection</button></div>' : ''}
    ${result ? `<div class="feedback ${result.ok ? '' : 'bad'}" role="status"><strong>${result.ok ? 'Bonne réponse' : `${multiple ? 'Bonnes réponses' : 'Bonne réponse'} : ${correctLetters.join(', ')}`}</strong>${result.ok ? `<div>${escape(result.message)}</div>` : ''}${!result.ok || question.explanation ? correction(index,id) : ''}</div><div class="actions"><button id="next" class="primary">${nextLabel}</button></div>` : ''}
    ${question.explanation ? `<p class="ocr"><a href="${qcmSource}" target="_blank" rel="noopener">Source du QCM</a></p>` : `<details class="ocr"><summary>Vérifier dans le PDF</summary>${question.sourceNote ? `<p>${escape(question.sourceNote)}</p>` : ''}<div class="question"><img src="${question.image}" loading="lazy" alt="Question ${id+1} dans le PDF, avec les réponses dans leur ordre original"></div></details>`}
    </article></section>`;
  app.querySelector('[data-home]').onclick = showHome;
  const validate = app.querySelector('#validate');
  app.querySelectorAll('[data-letter]').forEach(button => button.onclick = () => {
    const letter = button.dataset.letter;
    if (!multiple) return submit([letter]);
    if (game.selected.has(letter)) game.selected.delete(letter);
    else game.selected.add(letter);
    button.setAttribute('aria-pressed', String(game.selected.has(letter)));
    validate.disabled = game.selected.size === 0;
  });
  if (validate) validate.onclick = () => submit([...game.selected]);
  const next = app.querySelector('#next');
  if (next) {
    next.onclick = advance;
    next.focus({preventScroll:true});
    const friendCard = app.querySelector('.quiz-friend');
    if (friendCard.getBoundingClientRect().top < 0) friendCard.scrollIntoView({block:'start'});
  }
}
function submit(selected) {
  if (!game || game.result) return;
  const {index, target, position, mode} = game;
  const id = target[position];
  const question = themes[index].questions[id];
  if (!question) return;
  const chosen = selected.map(letter => game.order[letters.indexOf(letter)]);
  const correct = correctOptions(question);
  if (!chosen.length || chosen.includes(undefined)) return;
  const ok = chosen.length === correct.length && chosen.every(option => correct.includes(option));
  const before = answered(index);
  const hadEvolution = state.earned[index];
  state.answers[index] ??= {};
  state.answers[index][id] = ok;
  let message = '';
  let restored = false;
  if (ok) {
    state.streak++;
    if (state.streak === wave) {
      restored = state.hearts < maxHearts;
      state.hearts = Math.min(maxHearts,state.hearts+1);
      state.streak = 0;
      message = restored ? 'Cinq bonnes réponses ! Tu récupères un cœur.' : 'Cinq bonnes réponses ! Tes cœurs sont déjà pleins.';
    } else {
      message = `${state.streak} bonne${state.streak > 1 ? 's' : ''} réponse${state.streak > 1 ? 's' : ''} d’affilée.`;
    }
  } else {
    state.hearts--;
    state.streak = 0;
    if (state.hearts === 0) {
      if (mode === 'normal') delete state.answers[index];
      state.lastAnswer = correct.map(option => question.options[option]).join(' · ');
      state.restartAge = Math.min(3, Math.floor((before + 1) * 4 / themes[index].questions.length));
      state.restartTheme = index;
      state.restartQuestion = id;
      state.restartMode = mode;
      save();
      showGameOver();
      return;
    }
  }
  const questionCount = themes[index].questions.length;
  const previousAge = Math.min(3, Math.floor(4 * before / questionCount));
  const currentAge = Math.min(3, Math.floor(4 * answered(index) / questionCount));
  const newAge = currentAge > previousAge ? stages[currentAge] : null;
  if (complete(index)) state.earned[index] = true;
  game.result = {ok,selected,message,restored,newAge,growth: before < growthMilestone && answered(index) === growthMilestone,evolved: mode === 'normal' && !hadEvolution && complete(index)};
  save();
  showQuestion();
}
function advance() {
  if (!game?.result) return;
  const evolved = game.result.evolved;
  game.position++;
  game.order = null;
  game.selected.clear();
  game.result = null;
  if (game.position === game.target.length) showEnd(evolved);
  else showQuestion();
  window.scrollTo(0,0);
}
function showEnd(evolved) {
  const {index, mode, target} = game;
  const n = index % companions.length;
  const errors = Object.values(log(index)).filter(x => !x).length;
  const message = evolved ? `${companions[n]} ${level(n) === 4 ? `maîtrise son pouvoir : ${powers[n]}` : `grandit : ${stages[level(n)]}`} !`
    : mode === 'review' && target.length ? 'Rattrapage terminé.' : 'Ce portail est terminé.';
  app.innerHTML = `<section class="card book celebrate"><h1>${escape(themes[index].title)}</h1>
    ${evolved ? fullBody(n) : '<img src="foret.webp" alt="Les trois compagnons devant un livre illuminé">'}<h2>${message}</h2>
    <p>${answered(index)}/${themes[index].questions.length} questions répondues · ${errors} à revoir</p>
    <div class="actions" style="justify-content:center"><button id="return" class="primary">Retour à la carte</button>
    ${errors ? '<button id="review">Rejouer mes erreurs</button>' : ''}</div></section>`;
  app.querySelector('#return').onclick = showHome;
  const review = app.querySelector('#review');
  if (review) review.onclick = () => start(index,'review');
}
const mockExamKey = 'les-portails-du-savoir-examen-v1';
const examLength = 100;
let mockExam;
try {
  mockExam = JSON.parse(localStorage.getItem(mockExamKey));
} catch {
  mockExam = null;
}

function shuffled(items) {
  const order = [...items];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

function startMockExam() {
  const groups = themes.map((theme, index) => shuffled(theme.questions.flatMap((question, id) =>
    correctOptions(question).length === 1 ? [{index, id}] : [])));
  const perTheme = Math.floor(examLength / groups.length);
  const selection = groups.flatMap(group => group.slice(0, perTheme));
  const extra = shuffled(groups).slice(0, examLength - selection.length);
  selection.push(...extra.map(group => group[perTheme]));
  mockExam = {
    items: shuffled(selection).map(({index, id}) => ({index, id, order: choiceOrder(themes[index].questions[id])})),
    responses: [],
    position: 0
  };
  saveMockExam();
  showMockExam();
}

function saveMockExam() {
  try { localStorage.setItem(mockExamKey, JSON.stringify(mockExam)); } catch { storageIssue = true; }
}

function showMockExam() {
  game = null;
  hud();
  const heading = '<div class="bar"><button class="plain" id="exam-home">Carte des thèmes</button><span>Examen blanc</span></div>';
  if (!mockExam) {
    app.innerHTML = `<section class="play">${heading}<article class="card">
      <h1>Examen blanc</h1><p>100 questions mélangées des 12 sujets. Une seule bonne réponse par question.</p>
      <p><b>+1</b> bonne réponse · <b>−1</b> erreur · <b>0</b> question passée</p>
      <p>Les cœurs de l’aventure ne s’appliquent pas à l’examen blanc.</p>
      <button class="primary" id="exam-start">Commencer l’examen</button></article></section>`;
    app.querySelector('#exam-start').onclick = startMockExam;
  } else {
    renderMockExam(heading);
  }
  app.querySelector('#exam-home').onclick = showHome;
  window.scrollTo(0, 0);
}

function renderMockExam(heading) {
  const {items, position, responses} = mockExam;
  let correct = 0;
  let wrong = 0;
  let skipped = 0;
  for (const result of responses) {
    if (result === null) skipped++;
    else if (result) correct++;
    else wrong++;
  }
  const score = correct - wrong;
  if (position >= items.length) {
    app.innerHTML = `<section class="play">${heading}<article class="card">
      <h1>Bilan de l’examen</h1><p class="exam-score">Score <b>${score} / ${examLength}</b></p>
      <p>${correct} bonnes réponses · ${wrong} erreurs · ${skipped} questions passées</p>
      <button class="primary" id="exam-start">Nouvel examen</button></article></section>`;
    app.querySelector('#exam-start').onclick = startMockExam;
    return;
  }
  const {index, id, order} = items[position];
  const question = themes[index].questions[id];
  const answer = correctOptions(question)[0];
  const answered = position < responses.length;
  const result = responses[position];
  app.innerHTML = `<section class="play">${heading}<article class="card">
    <div class="bar"><h1>Question ${position + 1}/${examLength}</h1><span class="exam-score">Score <b>${score}</b></span></div>
    <p class="question-text">${escape(question.prompt)}</p>
    <div class="answer-list" aria-label="Choisir une réponse">${order.map((option, i) =>
      `<button data-exam-option="${option}" ${answered ? 'disabled' : ''} class="${answered && option === answer ? 'correct' : ''}"><span class="choice-letter" aria-hidden="true">${letters[i]}</span><span>${escape(question.options[option])}</span></button>`
    ).join('')}</div>
    ${answered ? `<div class="feedback ${result === false ? 'bad' : ''}" role="status"><strong>${result === true ? 'Bonne réponse · +1' : result === false ? 'Réponse incorrecte · −1' : 'Question passée · 0'}</strong>${result !== true ? correction(index,id) : ''}</div>
      <div class="actions"><button class="primary" id="exam-next">${position + 1 === examLength ? 'Voir le bilan' : 'Question suivante'}</button></div>`
      : '<div class="actions"><button class="plain" id="exam-skip">Passer la question (0 point)</button></div>'}
    </article></section>`;
  function record(result) {
    if (mockExam.responses.length !== position) return;
    mockExam.responses.push(result);
    saveMockExam();
    showMockExam();
    app.querySelector('#exam-next').focus();
  }
  app.querySelectorAll('[data-exam-option]').forEach(button => {
    button.onclick = () => record(Number(button.dataset.examOption) === answer);
  });
  const skip = app.querySelector('#exam-skip');
  if (skip) skip.onclick = () => record(null);
  const next = app.querySelector('#exam-next');
  if (next) next.onclick = () => {
    mockExam.position++;
    saveMockExam();
    showMockExam();
  };
}

document.querySelector('#home').onclick = showHome;
document.addEventListener('keydown', event => {
  const letter = event.key.toUpperCase();
  if (event.target.tagName === 'BUTTON' && event.key === ' ') return;
  if (game && !game.result && /^[A-E]$/.test(letter) && !event.altKey && !event.ctrlKey && !event.metaKey) app.querySelector(`[data-letter="${letter}"]`)?.click();
});
showHome();
