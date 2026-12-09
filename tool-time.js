import { area, button, choice, download, el, field, format, panel, report, table, textResult, toggle } from './ui.js';
import { businessDays, clockText, dateDifference } from './time-core.js';

function localToday() {
  const now = new Date();
  const local = new Date(+now - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}
function dates(first = 'Data początkowa', last = 'Data końcowa') {
  const [a, start] = field(first, { type: 'date' });
  const [b, end] = field(last, { type: 'date', value: localToday() });
  return [el('div', { class: 'split' }, a, b), start, end];
}
function wiek(root) {
  const [fields, start, end] = dates('Data urodzenia lub początkowa');
  panel(root, [fields], 'Oblicz różnicę', () => {
    const result = dateDifference(start.value, end.value);
    return el('div', { class: 'stack' }, table(['Miara', 'Wynik'], [
      ['Pełne lata', format(result.years, 0)], ['Pozostałe miesiące', format(result.months, 0)],
      ['Pozostałe dni', format(result.days, 0)], ['Łącznie dni', format(result.total, 0)]
    ]), el('p', {}, 'Obliczenia korzystają z dat kalendarzowych. Gdy w miesiącu końcowym nie występuje dany dzień, przyjmowany jest ostatni dzień miesiąca.'));
  });
}
function robocze(root) {
  const [fields, start, end] = dates();
  const [polishLabel, polish] = toggle('Uwzględnij święta ustawowe w Polsce', true);
  const [startLabel, includeStart] = toggle('Wlicz datę początkową', true);
  const [endLabel, includeEnd] = toggle('Wlicz datę końcową', true);
  panel(root, [fields, polishLabel, startLabel, endLabel], 'Policz dni robocze', () => {
    const result = businessDays(start.value, end.value, { polish: polish.checked, includeStart: includeStart.checked, includeEnd: includeEnd.checked });
    return el('div', { class: 'stack' }, table(['Rodzaj', 'Liczba dni'], [
      ['Dni robocze', format(result.working, 0)], ['Soboty i niedziele', format(result.weekends, 0)],
      ['Święta od poniedziałku do piątku', format(result.holidays, 0)], ['Cały zakres', format(result.total, 0)]
    ]), el('p', {}, 'Kalendarz zakłada pracę od poniedziałku do piątku. Indywidualne grafiki, odebrane dni wolne za soboty i decyzje wyjątkowe są poza obliczeniem.'),
    el('a', { href: 'https://eli.gov.pl/eli/DU/2025/296/ogl' }, 'Ustawa o dniach wolnych od pracy (tekst jednolity z 2025 r.)'));
  });
}
function zegar(root) {
  const [modeLabel, mode] = choice('Tryb', [['stopwatch', 'Stoper'], ['timer', 'Minutnik']]);
  const [minLabel, min] = field('Minuty', { type: 'number', min: 0, max: 1440, value: 5 });
  const [secLabel, sec] = field('Sekundy', { type: 'number', min: 0, max: 59, value: 0 });
  const durationInputs = el('div', { class: 'split', hidden: true }, minLabel, secLabel);
  const face = el('output', { class: 'clock-display', 'aria-live': 'off', 'aria-label': 'Aktualny czas' });
  const feedback = report();
  let interval;
  let lastStarted = 0;
  let stored = 0;
  let active = false;
  let initialized = false;
  const readyDuration = () => Math.max(0, (Number(min.value) * 60 + Number(sec.value)) * 1000);
  function paint() {
    const timer = mode.value === 'timer';
    const elapsed = active ? performance.now() - lastStarted : 0;
    const value = timer ? Math.max(0, (initialized ? stored : readyDuration()) - elapsed) : stored + elapsed;
    face.textContent = clockText(timer ? Math.ceil(value / 1000) * 1000 : value, !timer);
    if (active && timer && value === 0) {
      stop();
      stored = 0;
      initialized = false;
      feedback.textContent = 'Minutnik zakończył odliczanie.';
      pause.disabled = true;
      start.disabled = false;
    }
  }
  function stop() {
    clearInterval(interval);
    active = false;
    start.disabled = false;
    pause.disabled = true;
    mode.disabled = min.disabled = sec.disabled = false;
  }
  const start = button('Start', () => {
    if (mode.value === 'timer' && !initialized) {
      if (!Number.isInteger(min.valueAsNumber) || !Number.isInteger(sec.valueAsNumber) || readyDuration() < 1000 ||
          min.valueAsNumber < 0 || min.valueAsNumber > 1440 || sec.valueAsNumber < 0 || sec.valueAsNumber > 59) {
        feedback.textContent = 'Ustaw od 1 sekundy do 1440 minut i 59 sekund.';
        return;
      }
      stored = readyDuration();
    }
    initialized = true;
    active = true;
    feedback.textContent = mode.value === 'timer' ? 'Minutnik działa.' : 'Stoper działa.';
    lastStarted = performance.now();
    start.disabled = true;
    pause.disabled = false;
    mode.disabled = min.disabled = sec.disabled = true;
    interval = setInterval(paint, 25);
    paint();
  }, 'button primary');
  const pause = button('Pauza', () => {
    const elapsed = performance.now() - lastStarted;
    stored = mode.value === 'timer' ? Math.max(0, stored - elapsed) : stored + elapsed;
    stop();
    paint();
    feedback.textContent = 'Wstrzymano.';
  });
  const reset = () => {
    stop();
    stored = 0;
    initialized = false;
    feedback.textContent = '';
    durationInputs.hidden = mode.value !== 'timer';
    paint();
  };
  mode.addEventListener('change', reset);
  min.addEventListener('input', reset);
  sec.addEventListener('input', reset);
  root.append(modeLabel, durationInputs, face, el('div', { class: 'actions' }, start, pause, button('Resetuj', reset)), feedback);
  reset();
  return () => clearInterval(interval);
}
function odliczanie(root) {
  const [label, input] = field('Data i godzina', { type: 'datetime-local' });
  let interval;
  panel(root, [label, el('p', {}, 'Godzina jest odczytywana w lokalnej strefie ustawionej na urządzeniu.')], 'Uruchom odliczanie', (result) => {
    clearInterval(interval);
    const date = new Date(input.value);
    if (!input.value || Number.isNaN(+date)) throw new Error('Wybierz poprawną datę i godzinę.');
    const face = el('output', { class: 'clock-display', 'aria-live': 'off', 'aria-label': 'Pozostały czas' });
    const status = report();
    const update = () => {
      const remaining = +date - Date.now();
      const seconds = Math.max(0, Math.ceil(remaining / 1000));
      face.textContent = `${format(Math.floor(seconds / 86400), 0)} d  ${clockText((seconds % 86400) * 1000)}`;
      if (remaining <= 0) { clearInterval(interval); status.textContent = 'Wybrany termin minął.'; }
    };
    interval = setInterval(update, 500);
    update();
    result.append(el('div', { class: 'stack' }, face, status, button('Zatrzymaj', () => {
      clearInterval(interval);
      status.textContent = 'Odliczanie zatrzymane.';
    })));
  });
  return () => clearInterval(interval);
}
function zadania(root, context) {
  const [label, input] = field('Nowe zadanie', { maxlength: 500, autocomplete: 'off' });
  const list = el('ul', { class: 'task-list' });
  const status = report();
  function write(tasks) {
    try { context.save({ tasks }); render(); }
    catch (error) { render(); status.textContent = error.message; }
  }
  function render() {
    const tasks = context.data().tasks;
    list.replaceChildren(...tasks.map((task, i) => {
      const [entry, check] = toggle(task.text, task.done);
      check.addEventListener('change', () => {
        write(tasks.map((other, j) => i === j ? { ...other, done: check.checked } : other));
        list.children[i]?.querySelector('input').focus();
      });
      const remove = button('Usuń', () => {
        write(tasks.filter((_, n) => n !== i));
        input.focus();
      }, 'button secondary', { 'aria-label': `Usuń zadanie: ${task.text}` });
      return el('li', { class: task.done ? 'task-done' : '' }, entry, remove);
    }));
    status.textContent = tasks.length ? `Ukończono ${tasks.filter(task => task.done).length} z ${tasks.length} zadań.` : 'Lista zadań jest pusta.';
  }
  function add() {
    const text = input.value.trim();
    if (!text) { status.textContent = 'Wpisz treść zadania.'; return; }
    if (context.data().tasks.length >= 500) { status.textContent = 'Limit wynosi 500 zadań.'; return; }
    write([...context.data().tasks, { text, done: false }]);
    input.value = '';
    input.focus();
  }
  input.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.isComposing) add(); });
  root.append(label, el('div', { class: 'actions' }, button('Dodaj zadanie', add, 'button primary')), status, list);
  render();
}
function randomIndex(max) {
  const pool = new Uint32Array(1);
  const cutoff = 2 ** 32 - (2 ** 32 % max);
  do { crypto.getRandomValues(pool); } while (pool[0] >= cutoff);
  return pool[0] % max;
}
function losowanie(root) {
  const [label, input] = area('Opcje (jedna w wierszu)', '', 6);
  input.maxLength = 10000;
  panel(root, [label], 'Zakręć kołem i wylosuj', () => {
    const options = input.value.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    if (options.length < 2 || options.length > 50) throw new Error('Podaj od 2 do 50 opcji. Powtórzone wiersze mają oddzielne miejsca.');
    const chosen = randomIndex(options.length);
    const wheel = el('canvas', { width: 360, height: 360, class: 'wheel', 'aria-hidden': 'true' });
    const ctx = wheel.getContext('2d');
    const slice = Math.PI * 2 / options.length;
    const colors = ['#155747', '#964f2e', '#575298', '#274b85', '#426b35'];
    options.forEach((value, i) => {
      const start = (i - chosen - .5) * slice - Math.PI / 2;
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath(); ctx.moveTo(180, 180); ctx.arc(180, 180, 168, start, start + slice); ctx.closePath(); ctx.fill();
      if (options.length <= 24) {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 16px system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const center = start + slice / 2;
        ctx.fillText(options.length <= 8 && value.length <= 16 ? value : String(i + 1), 180 + 120 * Math.cos(center), 180 + 120 * Math.sin(center), 84);
      }
    });
    ctx.fillStyle = '#f9d570';
    ctx.beginPath(); ctx.moveTo(164, 3); ctx.lineTo(196, 3); ctx.lineTo(180, 36); ctx.closePath(); ctx.fill();
    return el('div', { class: 'stack' }, wheel, el('strong', {}, `Wynik losowania: ${options[chosen]}`));
  });
}
function lista(root) {
  const [label, input] = area('Pozycje listy, każda w osobnym wierszu', '', 8);
  input.maxLength = 50000;
  panel(root, [label], 'Utwórz listę kontrolną', () => {
    const values = input.value.split(/\r?\n/).map(value => value.trim()).filter(Boolean);
    if (!values.length || values.length > 250) throw new Error('Podaj od 1 do 250 pozycji.');
    const checks = values.map(value => toggle(value));
    const create = (markdown) => checks.map(([label, checked], i) => markdown ?
      `- [${checked.checked ? 'x' : ' '}] ${values[i]}` : `${checked.checked ? '☑' : '☐'} ${values[i]}`).join('\n');
    return el('div', { class: 'stack' }, checks.map(([label]) => label), el('div', { class: 'actions' },
      button('Pobierz Markdown', () => download(create(true), 'lista-kontrolna.md')),
      button('Pobierz tekst', () => download(create(false), 'lista-kontrolna.txt'))));
  });
}
export const views = { wiek, robocze, zegar, odliczanie, zadania, losowanie, lista };
