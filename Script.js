/* =========================================================
   RPS Arena - game logic (vanilla JavaScript)
   ========================================================= */
(() => {
  'use strict';

  /* ---------- Game data ---------- */
  // Each choice lists the choice it beats, so one rule table drives everything.
  const CHOICES = {
    rock:     { label: 'Rock',     emoji: '✊', beats: 'scissors' },
    paper:    { label: 'Paper',    emoji: '✋', beats: 'rock' },
    scissors: { label: 'Scissors', emoji: '✌️', beats: 'paper' },
  };
  const CHOICE_KEYS = Object.keys(CHOICES);
  const KEY_MAP = { r: 'rock', p: 'paper', s: 'scissors' };

  const COUNTDOWN_STEPS = ['3', '2', '1'];
  const COUNTDOWN_STEP_MS = 450;
  const HISTORY_LIMIT = 5;
  const STORAGE_KEYS = { best: 'rps-arena-best-score', sound: 'rps-arena-sound' };

  const OUTCOMES = {
    win:  { message: 'You win!',  sound: 'win' },
    lose: { message: 'You lose!', sound: 'lose' },
    draw: { message: 'Draw!',     sound: 'draw' },
  };

  /* ---------- DOM references ---------- */
  const $ = (id) => document.getElementById(id);
  const els = {
    playerScore: $('player-score'),
    computerScore: $('computer-score'),
    bestScore: $('best-score'),
    streakValue: $('streak-value'),
    historyList: $('history-list'),
    playerCard: $('player-card'),
    computerCard: $('computer-card'),
    playerHand: $('player-hand'),
    computerHand: $('computer-hand'),
    playerLabel: $('player-choice-label'),
    computerLabel: $('computer-choice-label'),
    countdown: $('countdown'),
    result: $('result-message'),
    resetBtn: $('reset-btn'),
    soundToggle: $('sound-toggle'),
    choiceButtons: Array.from(document.querySelectorAll('.choice')),
  };

  /* ---------- State ---------- */
  const state = {
    playerScore: 0,
    computerScore: 0,
    bestScore: readStorage(STORAGE_KEYS.best, 0, Number),
    streak: 0,
    history: [],
    soundOn: readStorage(STORAGE_KEYS.sound, 'on') !== 'off',
    isPlaying: false,
    roundToken: 0, // incremented on every round/reset so stale timers can bail out
  };

  /* ---------- Storage helpers (safe when storage is blocked) ---------- */
  function readStorage(key, fallback, parse = String) {
    try {
      const value = localStorage.getItem(key);
      if (value === null) return fallback;
      const parsed = parse(value);
      return Number.isNaN(parsed) ? fallback : parsed;
    } catch (error) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, String(value));
    } catch (error) {
      /* storage unavailable - the game still works without persistence */
    }
  }

  /* ---------- Sound (Web Audio, no audio files needed) ---------- */
  let audioContext = null;

  // [frequency Hz, duration s, wave type] played one after another
  const SOUNDS = {
    click: [[440, 0.06, 'triangle']],
    tick:  [[620, 0.07, 'square']],
    win:   [[523, 0.12, 'triangle'], [659, 0.12, 'triangle'], [784, 0.22, 'triangle']],
    lose:  [[392, 0.16, 'sawtooth'], [311, 0.16, 'sawtooth'], [220, 0.28, 'sawtooth']],
    draw:  [[440, 0.14, 'sine'], [440, 0.14, 'sine']],
    reset: [[330, 0.08, 'triangle'], [247, 0.12, 'triangle']],
  };

  function playSound(name) {
    if (!state.soundOn || !SOUNDS[name]) return;
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      audioContext = audioContext || new AudioCtor();
      if (audioContext.state === 'suspended') audioContext.resume();

      let startAt = audioContext.currentTime;
      SOUNDS[name].forEach(([frequency, duration, type]) => {
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.type = type;
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, startAt);
        gain.gain.exponentialRampToValueAtTime(0.09, startAt + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
        oscillator.connect(gain).connect(audioContext.destination);
        oscillator.start(startAt);
        oscillator.stop(startAt + duration + 0.02);
        startAt += duration;
      });
    } catch (error) {
      /* audio is optional; ignore failures */
    }
  }

  /* ---------- Small utilities ---------- */
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const randomChoice = () => CHOICE_KEYS[Math.floor(Math.random() * CHOICE_KEYS.length)];

  // Restart a CSS animation by toggling its class.
  function replayAnimation(element, className) {
    element.classList.remove(className);
    void element.offsetWidth; // force reflow
    element.classList.add(className);
  }

  function getOutcome(playerChoice, computerChoice) {
    if (playerChoice === computerChoice) return 'draw';
    return CHOICES[playerChoice].beats === computerChoice ? 'win' : 'lose';
  }

  /* ---------- Rendering ---------- */
  function renderScores() {
    els.playerScore.textContent = state.playerScore;
    els.computerScore.textContent = state.computerScore;
    els.bestScore.textContent = state.bestScore;
    els.streakValue.textContent = state.streak;
  }

  function renderHistory() {
    els.historyList.replaceChildren();
    if (state.history.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'history__empty';
      empty.textContent = 'No rounds yet';
      els.historyList.append(empty);
      return;
    }
    state.history.forEach(({ outcome, player, computer }) => {
      const item = document.createElement('li');
      item.className = `history__item history__item--${outcome}`;
      item.textContent = `${CHOICES[player].emoji} vs ${CHOICES[computer].emoji}`;
      item.title = `${CHOICES[player].label} vs ${CHOICES[computer].label}: ${outcome}`;
      els.historyList.append(item);
    });
  }

  function setChoicesDisabled(disabled) {
    els.choiceButtons.forEach((button) => { button.disabled = disabled; });
  }

  function setResult(text, outcome) {
    els.result.textContent = text;
    els.result.className = 'result' + (outcome ? ` is-${outcome}` : '');
    if (outcome) replayAnimation(els.result, 'is-pop');
  }

  function clearOutcomeStyles() {
    [els.playerCard, els.computerCard].forEach((card) => {
      card.classList.remove('is-winner', 'is-loser', 'is-draw');
    });
    els.choiceButtons.forEach((button) => button.classList.remove('is-selected'));
  }

  function showShake() {
    [els.playerHand, els.computerHand].forEach((hand) => {
      hand.textContent = CHOICES.rock.emoji;
      hand.classList.remove('is-revealed');
      hand.classList.add('is-shaking');
    });
    els.playerLabel.textContent = '...';
    els.computerLabel.textContent = '...';
  }

  function showReveal(playerChoice, computerChoice, outcome) {
    [els.playerHand, els.computerHand].forEach((hand) => hand.classList.remove('is-shaking'));

    els.playerHand.textContent = CHOICES[playerChoice].emoji;
    els.computerHand.textContent = CHOICES[computerChoice].emoji;
    replayAnimation(els.playerHand, 'is-revealed');
    replayAnimation(els.computerHand, 'is-revealed');

    els.playerLabel.textContent = CHOICES[playerChoice].label;
    els.computerLabel.textContent = CHOICES[computerChoice].label;

    if (outcome === 'win') {
      els.playerCard.classList.add('is-winner');
      els.computerCard.classList.add('is-loser');
    } else if (outcome === 'lose') {
      els.computerCard.classList.add('is-winner');
      els.playerCard.classList.add('is-loser');
    } else {
      els.playerCard.classList.add('is-draw');
      els.computerCard.classList.add('is-draw');
    }
  }

  /* ---------- Game flow ---------- */
  function applyOutcome(outcome, player, computer) {
    if (outcome === 'win') {
      state.playerScore += 1;
      state.streak += 1;
    } else if (outcome === 'lose') {
      state.computerScore += 1;
      state.streak = 0;
    }
    // Draws leave the scores and the streak untouched.

    let newBest = false;
    if (state.playerScore > state.bestScore) {
      state.bestScore = state.playerScore;
      writeStorage(STORAGE_KEYS.best, state.bestScore);
      newBest = true;
    }

    state.history.unshift({ outcome, player, computer });
    state.history = state.history.slice(0, HISTORY_LIMIT);

    renderScores();
    renderHistory();

    if (outcome === 'win') replayAnimation(els.playerScore, 'bump');
    if (outcome === 'lose') replayAnimation(els.computerScore, 'bump');
    if (newBest) replayAnimation(els.bestScore, 'bump');

    return newBest;
  }

  async function playRound(playerChoice) {
    if (state.isPlaying || !CHOICES[playerChoice]) return; // block clicks mid-round

    state.isPlaying = true;
    const token = ++state.roundToken;

    // Lock the controls and start the shake animation.
    setChoicesDisabled(true);
    clearOutcomeStyles();
    els.choiceButtons
      .find((button) => button.dataset.choice === playerChoice)
      .classList.add('is-selected');
    setResult('Get ready...');
    playSound('click');
    showShake();

    // 3 - 2 - 1 countdown
    els.countdown.classList.add('is-counting');
    for (const step of COUNTDOWN_STEPS) {
      els.countdown.textContent = step;
      playSound('tick');
      await wait(COUNTDOWN_STEP_MS);
      if (token !== state.roundToken) return; // game was reset mid-round
    }
    els.countdown.classList.remove('is-counting');
    els.countdown.textContent = 'VS';

    // Resolve the round.
    const computerChoice = randomChoice();
    const outcome = getOutcome(playerChoice, computerChoice);

    showReveal(playerChoice, computerChoice, outcome);
    const newBest = applyOutcome(outcome, playerChoice, computerChoice);

    const suffix = outcome === 'win' && newBest ? ' New best!' : '';
    setResult(OUTCOMES[outcome].message + suffix, outcome);
    playSound(OUTCOMES[outcome].sound);

    state.isPlaying = false;
    setChoicesDisabled(false);
  }

  function resetGame() {
    state.roundToken += 1; // cancels any round still counting down
    state.isPlaying = false;
    state.playerScore = 0;
    state.computerScore = 0;
    state.streak = 0;
    state.history = [];

    [els.playerHand, els.computerHand].forEach((hand) => {
      hand.textContent = CHOICES.rock.emoji;
      hand.classList.remove('is-shaking', 'is-revealed');
    });
    els.playerLabel.textContent = 'Waiting';
    els.computerLabel.textContent = 'Waiting';
    els.countdown.classList.remove('is-counting');
    els.countdown.textContent = 'VS';

    clearOutcomeStyles();
    setChoicesDisabled(false);
    setResult('Choose your move');
    renderScores();
    renderHistory();
    playSound('reset');
    // bestScore is intentionally kept: it is your all-time record.
  }

  /* ---------- Sound toggle ---------- */
  function renderSoundToggle() {
    const label = state.soundOn ? 'Sound on' : 'Sound off';
    els.soundToggle.setAttribute('aria-pressed', String(state.soundOn));
    els.soundToggle.setAttribute('aria-label', `Sound effects: ${state.soundOn ? 'on' : 'off'}`);
    els.soundToggle.querySelector('.sound-toggle__icon').textContent = state.soundOn ? '🔊' : '🔇';
    els.soundToggle.querySelector('.sound-toggle__text').textContent = label;
  }

  function toggleSound() {
    state.soundOn = !state.soundOn;
    writeStorage(STORAGE_KEYS.sound, state.soundOn ? 'on' : 'off');
    renderSoundToggle();
    playSound('click'); // only audible when turning sound on
  }

  /* ---------- Events ---------- */
  els.choiceButtons.forEach((button) => {
    button.addEventListener('click', () => playRound(button.dataset.choice));
  });

  els.resetBtn.addEventListener('click', resetGame);
  els.soundToggle.addEventListener('click', toggleSound);

  // Keyboard controls: R = Rock, P = Paper, S = Scissors
  document.addEventListener('keydown', (event) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const choice = KEY_MAP[event.key.toLowerCase()];
    if (choice) {
      event.preventDefault();
      playRound(choice);
    }
  });

  /* ---------- Init ---------- */
  renderScores();
  renderHistory();
  renderSoundToggle();
})();
