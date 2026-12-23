// The match screens: questions, feedback and the final result.
import { createAnswer } from './engine/answers.js';
import { finishMatch, matchProgress, resultFor, shuffle } from './engine/match.js';
import { DIFFICULTIES, RESULTS, SUBJECTS, scorelineFor } from './theme/football.js';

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
  const byId = new Map(questions.map((question) => [question.id, question]));
  let match = null;
  let question = null;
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
    showMarks(marks);
    $('match-count').textContent = `Question ${position + 1} of ${marks.length}`;
    $('match-score').textContent = `${score} right so far`;
    $('question').textContent = question.question;
    $('options').replaceChildren(...shuffle(question.options).map((option, index) => {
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
    const correct = chosen === question.answer;
    for (const button of $('options').querySelectorAll('button')) {
      const { option } = button.dataset;
      button.disabled = true;
      if (option === question.answer) {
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
    $('verdict').textContent = correct ? 'Right!' : `Not this time. Right answer: ${question.answer}`;
    $('explanation').textContent = question.explanation;
    $('continue').textContent = complete ? 'Full time' : 'Next question';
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
        questionId: question.id, question, chosen, mode: 'match', matchId: match.id,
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

  function showResult() {
    const result = resultFor(match.score);
    $('result').className = `result ${result}`;
    $('result-title').textContent = RESULTS[result].title;
    $('result-us').textContent = $('club-name').textContent;
    $('result-line').textContent = scorelineFor(match.score);
    $('result-them').textContent = match.opponent;
    $('result-score').textContent = `${match.score} out of ${match.questionIds.length} right`;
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
    if (matchProgress(match, answers).complete) {
      match = finishMatch(match, answers);
      await store.saveMatch(match);
      showResult();
      return;
    }
    $('match-subject').textContent = SUBJECTS[match.subject];
    $('match-opponent').textContent = `v ${match.opponent}`;
    showDifficulty($('match-difficulty'), match.difficulty);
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

  $('continue').addEventListener('click', next);
  $('leave').addEventListener('click', onLeave);
  $('result-done').addEventListener('click', onLeave);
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
      else if (stage === 'over') onLeave();
    }
  });

  return { open };
}
