// The match and training screens: questions, feedback and the final result.
import { createAnswer } from './engine/answers.js';
import { finishMatch, matchProgress, resultFor } from './engine/match.js';
import { shuffle } from './engine/pick.js';
import { rematchStates } from './engine/rematches.js';
import { POINTS } from './engine/season.js';
import { DIFFICULTIES, RESULTS, SUBJECTS, pointsText, rematchNews, scorelineFor } from './theme/football.js';

const $ = (id) => document.getElementById(id);

function element(tag, className, text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

export function showDifficulty(badge, difficulty) {
  badge.textContent = DIFFICULTIES[difficulty].label;
  badge.className = `badge ${difficulty}`;
}

// onLeave runs when the player goes back to the club, finished or not.
export function startMatchScreen({ store, questions, onLeave }) {
  const isTraining = () => match.mode === 'training';
  const isRematch = () => Boolean(match.rematchIds?.includes(question.id));
  const byId = new Map(questions.map((question) => [question.id, question]));
  // Training has the same shape as a match, but isn't saved as one.
  let match = null;
  let question = null;
  // The wording on screen: the question itself or its variant.
  let wording = null;
  // 'asking', 'saving', 'answered' or 'over'. Stops double taps counting twice.
  let stage = 'over';

  function showMarks(marks) {
    $('marks').replaceChildren(...marks.map((mark, index) => {
      const state = mark === null ? (index === marks.indexOf(null) ? 'now' : '') : mark ? 'right' : 'wrong';
      return element('li', state, mark === null ? '' : mark ? '✓' : '✗');
    }));
  }

  function askNext(answers) {
    const { marks, score, position } = matchProgress(match, answers);
    question = byId.get(match.questionIds[position]);
    const usesVariant = Boolean(match.variantIds?.includes(question.id));
    wording = usesVariant ? question.variant : question;
    $('rematch').hidden = !isRematch();
    $('rematch').textContent = `Rematch: ${SUBJECTS[question.subject]}`;
    showMarks(marks);
    $('match-count').textContent = `Question ${position + 1} of ${marks.length}`;
    $('match-score').textContent = `${score} right so far`;
    $('question').textContent = wording.question;
    $('options').replaceChildren(...shuffle(wording.options).map((option, index) => {
      const button = element('button', 'option');
      button.type = 'button';
      button.dataset.option = option;
      const key = element('span', 'key', String(index + 1));
      key.setAttribute('aria-hidden', 'true');
      button.append(key, element('span', 'option-text', option));
      button.addEventListener('click', () => choose(option));
      const item = document.createElement('li');
      item.append(button);
      return item;
    }));
    $('show-hint').hidden = !question.hint;
    $('hint').hidden = true;
    $('feedback').hidden = true;
    $('match-error').textContent = '';
    stage = 'asking';
    $('content').scrollTo(0, 0);
    $('question').focus();
  }

  function showFeedback(chosen, answers) {
    const { answer } = wording;
    const correct = chosen === answer;
    for (const button of $('options').querySelectorAll('button')) {
      const { option } = button.dataset;
      button.disabled = true;
      if (option === answer) {
        button.classList.add('right');
        button.append(element('span', 'mark', correct ? '✓ Your answer' : '✓ Right answer'));
      } else if (option === chosen) {
        button.classList.add('wrong');
        button.append(element('span', 'mark', '✗ Your answer'));
      }
    }
    const { marks, score, complete } = matchProgress(match, answers);
    showMarks(marks);
    $('match-score').textContent = `${score} right so far`;
    $('show-hint').hidden = true;
    $('verdict').textContent = correct ? 'Right!' : `Not this time. Right answer: ${answer}`;
    $('explanation').textContent = wording.explanation;
    const news = rematchNews(rematchStates(answers).get(question.id), correct, isRematch());
    $('rematch-news').textContent = news;
    $('rematch-news').hidden = !news;
    $('continue').textContent = !complete ? 'Next question' : isTraining() ? 'Finish' : 'Full time';
    $('feedback').hidden = false;
    stage = 'answered';
    $('continue').focus();
    $('feedback').scrollIntoView({ block: 'nearest' });
  }

  async function choose(chosen) {
    if (stage !== 'asking') return;
    stage = 'saving';
    try {
      await store.addAnswer(createAnswer({
        questionId: question.id,
        question: wording,
        chosen,
        usedVariant: wording !== question,
        mode: isTraining() ? 'training' : 'match',
        matchId: match.id,
      }));
    } catch (error) {
      // Already answered, most likely in another tab. Carry on from there.
      if (error?.name === 'ConstraintError') return void open(match);
      $('match-error').textContent = "That answer didn't save. Try again.";
      stage = 'asking';
      return;
    }
    showFeedback(chosen, await store.allAnswers());
  }

  function showResult({ score, marks }) {
    const wrong = marks.length - score;
    $('scoreboard').hidden = isTraining();
    // Matches from before there were seasons have no points either.
    const forPoints = match.season !== undefined && !match.friendly;
    $('result-points').hidden = isTraining();
    $('result-points').textContent = forPoints
      ? pointsText(POINTS[resultFor(score)])
      : 'It was a friendly, so there are no points.';
    $('result-score').textContent = isTraining()
      ? `${score} out of ${marks.length} rematches won`
      : `${score} out of ${marks.length} right`;
    $('result-rematches').hidden = !wrong;
    $('result-rematches').textContent =
      `${wrong} ${wrong === 1 ? 'question' : 'questions'} will be back for a rematch.`;
    if (isTraining()) {
      $('result-title').textContent = 'Training done';
    } else {
      $('result-title').textContent = RESULTS[resultFor(score)].title;
      $('result-line').textContent = scorelineFor(score);
      $('result-us').textContent = $('club-name').textContent;
      $('result-them').textContent = match.opponent;
    }
    $('playing').hidden = true;
    $('result').hidden = false;
    stage = 'over';
    $('content').scrollTo(0, 0);
    $('result-title').focus();
  }

  // Starts a new match, or picks up one that was left.
  async function open(toOpen) {
    match = toOpen;
    const answers = await store.allAnswers();
    const progress = matchProgress(match, answers);
    if (progress.complete) {
      if (!isTraining()) await store.saveMatch(finishMatch(match, answers));
      showResult(progress);
      return;
    }
    $('match-difficulty').hidden = isTraining();
    if (isTraining()) {
      $('match-subject').textContent = 'Training';
      $('match-opponent').textContent = 'Win back the ones you missed';
    } else {
      $('match-subject').textContent = `${match.friendly ? 'Friendly: ' : ''}${SUBJECTS[match.subject]}`;
      $('match-opponent').textContent = `v ${match.opponent}`;
      showDifficulty($('match-difficulty'), match.difficulty);
    }
    $('leave').textContent = isTraining() ? 'Leave training' : 'Leave match';
    $('result').hidden = true;
    $('playing').hidden = false;
    askNext(answers);
  }

  async function next() {
    if (stage !== 'answered') return;
    stage = 'saving';
    try {
      await open(match);
    } catch {
      $('match-error').textContent = "That didn't save. Try again.";
      stage = 'answered';
    }
  }

  // Clears the screen, so the next match never opens with this one still showing.
  function leave() {
    $('playing').hidden = true;
    $('result').hidden = true;
    onLeave();
  }

  $('continue').addEventListener('click', next);
  $('leave').addEventListener('click', leave);
  $('result-done').addEventListener('click', leave);
  $('show-hint').addEventListener('click', () => {
    $('hint').textContent = question.hint;
    $('hint').hidden = false;
    $('show-hint').hidden = true;
  });

  document.addEventListener('keydown', (event) => {
    if ($('match').hidden || event.ctrlKey || event.metaKey || event.altKey) return;
    // Holding a key down must not answer and then skip the explanation.
    if (event.repeat) {
      if (event.key === 'Enter' || event.key === ' ') event.preventDefault();
      return;
    }
    if (/^[1-4]$/.test(event.key)) {
      $('options').querySelectorAll('button')[event.key - 1]?.click();
    } else if (event.key === 'Enter' && !event.target.closest('button')) {
      // A focused button already responds to Enter by itself.
      if (stage === 'answered') next();
      else if (stage === 'over' && !$('result').hidden) leave();
    }
  });

  return { open };
}
