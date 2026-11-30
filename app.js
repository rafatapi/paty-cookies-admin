const storageKey = 'cookies-paty:receita:v2';
const defaults = { factor: '1', white: 26, bites: 0, addIn: 'nenhum', checked: [] };
const format = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const list = document.querySelector('#ingredient-list');
const reset = document.querySelector('#clear');
const progress = document.querySelector('#progress');
const summary = document.querySelector('#recipe-summary');
const addIn = document.querySelector('#adicional');
const steps = document.querySelector('#steps');
const totalDisplay = document.querySelector('#cookie-total');
const countInputs = [...document.querySelectorAll('[data-dough]')];
const portionsInputs = [...document.querySelectorAll('input[name="porcao"]')];
const massReference = document.querySelector('#mass-reference');
const bowlWeight = document.querySelector('#bowl-weight');
const baseSplit = document.querySelector('#base-split');

function load() {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey));
    if (value && Object.hasOwn(portions, value.factor) && Object.hasOwn(addIns, value.addIn)
      && Number.isInteger(value.white) && value.white >= 0 && Array.isArray(value.checked)) {
      const factor = value.factor;
      const bites = value.bites ?? 0;
      if (Number.isInteger(bites) && bites >= 0 && value.white <= availableCookies(Number(factor), bites)) {
        return { ...value, bites };
      }
    }
    const previous = JSON.parse(localStorage.getItem('cookies-paty:receita:v1'));
    if (previous && Object.hasOwn(portions, previous.factor) && Object.hasOwn(addIns, previous.addIn)
      && Object.hasOwn(recipes, previous.recipe)) {
      const white = previous.recipe === 'branca' ? Number(previous.factor) * cookiesPerRecipe : 0;
      return { factor: previous.factor, white, bites: 0, addIn: previous.addIn, checked: [] };
    }
  } catch {
    // A calculadora continua disponível quando o navegador bloqueia o armazenamento.
  }
  return { ...defaults };
}

const state = load();
const totalCookies = () => Number(state.factor) * cookiesPerRecipe;
const remainingCookies = () => availableCookies(Number(state.factor), state.bites);
const chocolateCookies = () => remainingCookies() - state.white;
const grams = value => format.format(value) + '\u00a0g';

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // A sessão atual continua funcional.
  }
}

function updateProgress() {
  const items = [...list.querySelectorAll('input')];
  const checked = items.filter(item => item.checked);
  progress.textContent = checked.length + ' de ' + items.length + ' separados';
  reset.disabled = checked.length === 0;
  state.checked = checked.map(item => item.value);
  save();
}

function ingredientRow(ingredient) {
  const row = document.createElement('li');
  const label = document.createElement('label');
  const check = document.createElement('input');
  const name = document.createElement('span');
  const quantity = document.createElement('strong');
  check.type = 'checkbox';
  check.value = ingredient.id;
  check.checked = state.checked.includes(ingredient.id);
  name.className = 'ingredient-name';
  name.textContent = ingredient.name;
  quantity.textContent = format.format(ingredient.quantity) + '\u00a0' + ingredient.unit;
  label.append(check, name, quantity);
  row.append(label);
  return row;
}

function ingredientGroup(group) {
  const section = document.createElement('section');
  const title = document.createElement('h3');
  const rows = document.createElement('ul');
  title.textContent = group.label;
  rows.className = 'ingredient-list';
  rows.append(...group.ingredients.map(ingredientRow));
  section.append(title, rows);
  return section;
}

function syncCounts(active) {
  const counts = { branca: state.white, chocolate: chocolateCookies(), bites: state.bites };
  for (const input of countInputs) {
    input.max = input.dataset.dough === 'bites' ? Number(state.factor) * bitesPerRecipe : remainingCookies();
    if (input !== active) input.value = counts[input.dataset.dough];
  }
  const leftoverShares = (totalCookies() - remainingCookies()) * bitesPerRecipe - state.bites * cookiesPerRecipe;
  const leftover = leftoverShares * bitesPackageGrams / cookiesPerRecipe;
  const extraBites = Math.floor(((remainingCookies() - state.white) * bitesPerRecipe + leftoverShares) / cookiesPerRecipe);
  totalDisplay.textContent = remainingCookies() + ' cookies após reservar ' + grams(state.bites * bitesPackageGrams) + ' para Bites.'
    + (extraBites ? ' Convertendo a porção de chocolate em massa branca, cabem mais ' + extraBites + (extraBites === 1 ? ' pacote.' : ' pacotes.') : '')
    + (leftover ? ' Sobra estimada de massa branca: ' + grams(leftover) + '.' : ' Sem sobra estimada.');
}

function updateBaseSplit() {
  if (!bowlWeight.value) {
    baseSplit.textContent = '';
    return;
  }
  const gross = bowlWeight.valueAsNumber;
  if (!bowlWeight.validity.valid || !Number.isFinite(gross) || gross <= mixerBowlTare) {
    baseSplit.textContent = 'Informe um peso maior que a tara de ' + grams(mixerBowlTare) + '.';
    return;
  }
  const whiteEquivalent = totalCookies() - chocolateCookies();
  const weight = splitBaseByWeight(gross, whiteEquivalent, totalCookies());
  const parts = [];
  if (whiteEquivalent) parts.push(grams(weight.white) + ' para a branca');
  if (chocolateCookies()) parts.push(grams(weight.chocolate) + ' para a de chocolate');
  baseSplit.textContent = 'Peso da base sem a tigela: ' + grams(weight.net) + ' · ' + parts.join(' e ');
}

function render() {
  const factor = Number(state.factor);
  const chocolate = chocolateCookies();
  const groups = recipeBatch(factor, state.white, state.addIn, state.bites);
  summary.textContent = portions[state.factor] + ' · ' + state.white + ' brancos e ' + chocolate + ' de chocolate'
    + (state.bites ? ' · ' + state.bites + ' × Bites (' + grams(state.bites * bitesPackageGrams) + ')' : '');
  massReference.textContent = grams(doughGramsPerRecipe * factor) + ' de massa sem tigela · '
    + grams(doughGramsPerRecipe * factor + mixerBowlTare) + ' com a tigela';
  list.replaceChildren(...groups.map(ingredientGroup));
  steps.replaceChildren(...batchPreparation(totalCookies() - chocolate, chocolate, state.addIn).map(text => {
    const item = document.createElement('li');
    item.textContent = text;
    return item;
  }));
  updateBaseSplit();
  updateProgress();
}

for (const radio of portionsInputs) {
  radio.checked = radio.value === state.factor;
  radio.addEventListener('change', () => {
    const whiteShare = remainingCookies() ? state.white / remainingCookies() : 0;
    state.factor = radio.value;
    state.bites = Math.min(state.bites, Number(state.factor) * bitesPerRecipe);
    state.white = Math.round(whiteShare * remainingCookies());
    state.checked = [];
    bowlWeight.value = '';
    syncCounts();
    render();
  });
}

for (const input of countInputs) {
  input.addEventListener('input', () => {
    const count = input.valueAsNumber;
    const dough = input.dataset.dough;
    if (!Number.isInteger(count) || count < 0 || count > Number(input.max)) return;
    const previousWhite = state.white;
    const previousBites = state.bites;
    if (dough === 'bites') {
      state.bites = count;
      state.white = Math.min(state.white, remainingCookies());
    } else {
      state.white = dough === 'branca' ? count : remainingCookies() - count;
    }
    if (state.white !== previousWhite || state.bites !== previousBites) {
      state.checked = state.checked.filter(id => !id.includes(':'));
      render();
    }
    syncCounts(input);
  });
  input.addEventListener('blur', () => syncCounts());
}

addIn.value = state.addIn;
addIn.addEventListener('change', () => {
  state.addIn = addIn.value;
  state.checked = state.checked.filter(id => !id.endsWith(':gotas'));
  render();
});

bowlWeight.addEventListener('input', updateBaseSplit);
list.addEventListener('change', updateProgress);
reset.addEventListener('click', () => {
  for (const check of list.querySelectorAll('input')) check.checked = false;
  updateProgress();
  list.querySelector('input')?.focus();
});
syncCounts();
render();

const connection = document.querySelector('#connection');

function showConnection(message, ready = false) {
  connection.textContent = message;
  connection.hidden = false;
  connection.classList.toggle('ready', ready);
}

if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) {
  document.querySelector('#install').hidden = true;
}

if (location.protocol === 'file:') {
  showConnection('Arquivo local');
} else if ('serviceWorker' in navigator) {
  const worker = navigator.serviceWorker;
  const showReady = () => showConnection('Pronto para offline', true);
  if (worker.controller) showReady();
  worker.addEventListener('controllerchange', showReady, { once: true });
  worker.register('./sw.js').catch(() => {
    if (!worker.controller) showConnection('Offline indisponível');
  });
} else {
  showConnection('Offline requer HTTPS');
}
