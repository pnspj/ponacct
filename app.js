'use strict';

/**
 * @typedef {'asset' | 'liability' | 'equity' | 'revenue' | 'expense'} CategoryType
 * @typedef {'debit' | 'credit'} Side
 * @typedef {{ id: string, name: string, category: CategoryType, order: number }} Account
 * @typedef {{ id: string, debitAccountId: string, creditAccountId: string, amount: number, description: string }} JournalEntry
 */

// The single source of domain rules. Sign of a posting and badge inversion both
// derive from `home`, so no other code branches on category names.
const CATEGORIES = [
  { key: 'asset',     label: '資産',   statement: 'B/S', home: 'debit' },
  { key: 'liability', label: '負債',   statement: 'B/S', home: 'credit' },
  { key: 'equity',    label: '純資産', statement: 'B/S', home: 'credit' },
  { key: 'revenue',   label: '収益',   statement: 'P/L', home: 'credit' },
  { key: 'expense',   label: '費用',   statement: 'P/L', home: 'debit' },
];
const CATEGORY = Object.fromEntries(CATEGORIES.map((c) => [c.key, c]));
const SIDE_LABEL = { debit: '借方', credit: '貸方' };
const OPPOSITE = { debit: 'credit', credit: 'debit' };

// Box-diagram layout: B/S blocks on top, P/L blocks underneath, per side.
const BOX_COLUMNS = {
  debit: ['asset', 'expense'],
  credit: ['liability', 'equity', 'revenue'],
};
const SIDE_OF = Object.fromEntries(
  Object.entries(BOX_COLUMNS).flatMap(([side, cats]) => cats.map((c) => [c, side])),
);

const PRESET = {
  asset: ['現金', '普通預金', '売掛金', '商品', '前払費用', '備品'],
  liability: ['買掛金', '未払金', '借入金', '前受金', '預り金'],
  equity: ['資本金', '繰越利益剰余金'],
  revenue: ['売上', '受取利息', '受取手数料', '雑収入'],
  expense: ['仕入', '給料', '旅費交通費', '通信費', '消耗品費', '水道光熱費', '支払家賃', '支払利息'],
};

// ---------- State ----------

const STORAGE_KEY = 'ponacct:v1';

let seq = 0;
const nextId = (prefix) => `${prefix}_${++seq}`;

/** Persisted part of the state: everything the user entered or configured. */
const freshData = () => ({
  /** @type {Account[]} */
  accounts: CATEGORIES.flatMap(({ key }) =>
    PRESET[key].map((name, i) => ({ id: nextId('acc'), name, category: key, order: i + 1 })),
  ),
  /** @type {JournalEntry[]} */
  journals: [],
  tab: 'journal',
});

/** Parse saved data at the boundary; anything malformed is dropped so the rest of the app can trust it. */
function loadData() {
  let raw;
  try { raw = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { return null; }
  if (!raw || !Array.isArray(raw.accounts) || !Array.isArray(raw.journals)) return null;
  const accounts = raw.accounts
    .filter((a) => a && typeof a.id === 'string' && typeof a.name === 'string' && a.name.trim()
      && CATEGORY[a.category] && Number.isFinite(a.order))
    .map(({ id, name, category, order }) => ({ id, name, category, order }));
  const ids = new Set(accounts.map((a) => a.id));
  const journals = raw.journals
    .filter((j) => j && typeof j.id === 'string' && ids.has(j.debitAccountId) && ids.has(j.creditAccountId)
      && j.debitAccountId !== j.creditAccountId && Number.isInteger(j.amount) && j.amount > 0)
    .map(({ id, debitAccountId, creditAccountId, amount, description }) =>
      ({ id, debitAccountId, creditAccountId, amount, description: typeof description === 'string' ? description : '' }));
  return { accounts, journals, tab: raw.tab === 'accounts' ? 'accounts' : 'journal' };
}

function saveData() {
  const { accounts, journals, tab } = state;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ accounts, journals, tab })); } catch { /* storage unavailable: stay in-memory */ }
}

const state = {
  ...(loadData() ?? freshData()),
  /** Journal being edited in the input form; null means the form adds a new entry. */
  /** @type {string | null} */
  editingId: null,
};
// Continue ids after the largest saved one so new ids never collide.
seq = Math.max(seq, ...[...state.accounts, ...state.journals].map((x) => Number(x.id.split('_').pop()) || 0));

// ---------- Pure domain logic ----------

/** +1 when the account sits on its home side (increase), -1 otherwise (decrease). */
const effect = (account, side) => (CATEGORY[account.category].home === side ? 1 : -1);

const accountById = (id) => state.accounts.find((a) => a.id === id);
const journalById = (id) => state.journals.find((j) => j.id === id);

const accountsIn = (category) =>
  state.accounts.filter((a) => a.category === category).sort((a, b) => a.order - b.order);

function computeBalances() {
  const balances = new Map(state.accounts.map((a) => [a.id, 0]));
  for (const j of state.journals) {
    for (const [side, id] of [['debit', j.debitAccountId], ['credit', j.creditAccountId]]) {
      balances.set(id, balances.get(id) + j.amount * effect(accountById(id), side));
    }
  }
  return balances;
}

/** Per-category view of the balances: subtotal and the accounts with a non-zero balance. */
function summarize(balances) {
  return Object.fromEntries(CATEGORIES.map(({ key }) => {
    const items = accountsIn(key)
      .map((account) => ({ account, value: balances.get(account.id) }))
      .filter((i) => i.value !== 0);
    return [key, { items, total: items.reduce((s, i) => s + i.value, 0) }];
  }));
}

const isUsed = (accountId) =>
  state.journals.some((j) => j.debitAccountId === accountId || j.creditAccountId === accountId);

function renumber(category) {
  accountsIn(category).forEach((a, i) => { a.order = i + 1; });
}

// ---------- DOM helpers ----------

const $ = (sel) => document.querySelector(sel);
const yen = (n) => n.toLocaleString('ja-JP');
const journalForm = $('#journal-form');
const accountForm = $('#account-form');
const blockDialog = $('#block-dialog');

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k === 'class') node.className = v;
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...children.flat().filter((c) => c != null));
  return node;
}

/** @param {Account} account @param {Side | null} side null = master preview (normal state) */
function badge(account, side = null, { showSign = false } = {}) {
  const inverted = side != null && effect(account, side) < 0;
  const cat = CATEGORY[account.category];
  const title = side
    ? `${account.name}：${cat.label}（${cat.statement}）が${SIDE_LABEL[side]}に → ${inverted ? '減少' : '増加'}`
    : `${account.name}：${cat.label}（${cat.statement}）`;
  return el('span', { class: `badge badge--${account.category}${inverted ? ' is-inverted' : ''}`, title },
    account.name,
    showSign && side ? el('span', { class: 'sign' }, inverted ? '−' : '+') : null,
  );
}

function fillAccountSelect(select) {
  const prev = select.value;
  select.replaceChildren(
    el('option', { value: '' }, '選択'),
    ...CATEGORIES.map((c) =>
      el('optgroup', { label: `${c.label}（${c.statement}）` },
        ...accountsIn(c.key).map((a) => el('option', { value: a.id }, a.name)),
      ),
    ),
  );
  select.value = accountById(prev) ? prev : '';
}

function resetJournalForm() {
  state.editingId = null;
  journalForm.reset();
}

// ---------- Render ----------

function renderTabs() {
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('is-active', b.dataset.tab === state.tab));
  $('#tab-journal').hidden = state.tab !== 'journal';
  $('#tab-accounts').hidden = state.tab !== 'accounts';
}

function renderJournalForm() {
  const editing = state.editingId != null;
  journalForm.classList.toggle('is-editing', editing);
  journalForm.querySelector('button[type="submit"]').textContent = editing ? '更新' : '追加';
  journalForm.querySelector('[data-action="cancel-edit"]').hidden = !editing;
  fillAccountSelect(journalForm.debit);
  fillAccountSelect(journalForm.credit);
}

// Preview cells sit in the same grid columns as the selects above them.
function renderPreview() {
  const picks = [['debit', journalForm.debit.value], ['credit', journalForm.credit.value]]
    .map(([side, id]) => ({ side, acc: accountById(id) }));
  const cells = picks.map(({ side, acc }) => (acc
    ? el('div', {}, badge(acc, side, { showSign: true }))
    : el('div', { class: 'empty' }, `${SIDE_LABEL[side]}：未選択`)));
  const note = picks
    .filter(({ acc }) => acc)
    .map(({ side, acc }) => `${SIDE_LABEL[side]}＝${CATEGORY[acc.category].label}の${effect(acc, side) > 0 ? '増加' : '減少'}`)
    .join(' ／ ');
  $('#preview').replaceChildren(...cells, el('div', { class: 'preview-note' }, note));
}

function renderJournalList() {
  const list = $('#journal-list');
  if (state.journals.length === 0) {
    list.replaceChildren(el('li', { class: 'empty' }, 'まだ仕訳がありません'));
    return;
  }
  list.replaceChildren(...[...state.journals].reverse().map((j) =>
    el('li', { class: `journal-row jgrid${j.id === state.editingId ? ' is-editing' : ''}` },
      el('div', {}, badge(accountById(j.debitAccountId), 'debit')),
      el('div', {}, badge(accountById(j.creditAccountId), 'credit')),
      el('div', { class: 'amount num-cell' }, `${yen(j.amount)}円`),
      el('div', { class: 'desc', title: j.description }, j.description),
      el('div', { class: 'ops' },
        el('button', { class: 'icon-btn', type: 'button', dataset: { action: 'edit-journal', id: j.id } }, '編集'),
        el('button', { class: 'icon-btn danger', type: 'button', dataset: { action: 'delete-journal', id: j.id } }, '削除'),
      ),
    ),
  ));
}

function blockView(cat, summary) {
  const c = CATEGORY[cat];
  const { items, total } = summary[cat];
  return el('div', {
    class: `block cat-${cat}${c.statement === 'P/L' ? ' is-pl' : ''}`,
    role: 'button', tabindex: '0', title: 'クリックで拡大',
    dataset: { block: cat },
  },
    el('div', { class: 'block-head' },
      badge({ name: `${c.label}（${c.statement}）`, category: cat }),
      el('span', { class: 'block-total' }, yen(total)),
    ),
    el('ul', { class: 'block-items' },
      items.map(({ account, value }) => el('li', {},
        // A negative balance means the account has moved past zero toward its opposite side.
        badge(account, value < 0 ? OPPOSITE[c.home] : c.home),
        el('span', { class: `num${value < 0 ? ' neg' : ''}` }, yen(value)),
      )),
    ),
  );
}

const sideTotal = (side, summary) => BOX_COLUMNS[side].reduce((s, cat) => s + summary[cat].total, 0);

function renderBalance() {
  const summary = summarize(computeBalances());
  const totals = { debit: sideTotal('debit', summary), credit: sideTotal('credit', summary) };
  const grand = Math.max(totals.debit, totals.credit);
  // Before the first entry every block is shown as a map of the five elements;
  // afterwards only blocks that actually hold balances remain.
  const visible = (cat) => state.journals.length === 0 || summary[cat].items.length > 0;

  const column = (side) => el('div', { class: 'balance-col' },
    BOX_COLUMNS[side].filter(visible).map((cat) => {
      const node = blockView(cat, summary);
      // Block height tracks its share of the side total, so equal sides have equal area.
      node.style.flexGrow = String(grand > 0 ? Math.max(summary[cat].total, 0) / grand : 1);
      return node;
    }),
  );

  const balanced = totals.debit === totals.credit;
  $('#balance').replaceChildren(
    el('div', { class: 'balance-totals' },
      ...['debit', 'credit'].map((side) =>
        el('div', {}, `【${SIDE_LABEL[side]}合計】`, el('strong', {}, `${yen(totals[side])} 円`)),
      ),
    ),
    el('div', { class: 'balance-box' }, column('debit'), column('credit')),
    el('p', { class: `balance-check ${balanced ? 'ok' : 'ng'}` },
      balanced ? '✓ 借方合計 ＝ 貸方合計（資産＋費用 ＝ 負債＋純資産＋収益）' : '✗ 貸借不一致',
    ),
    el('p', { class: 'balance-note' }, 'ブロックの高さは金額に比例します（クリックで拡大）。四角＝B/S、丸＝P/L。白抜きは残高がマイナス（ホームポジションと逆）の科目です。'),
  );
}

function openBlockDialog(cat) {
  const summary = summarize(computeBalances());
  const side = SIDE_OF[cat];
  const sum = sideTotal(side, summary);
  const share = sum > 0 ? Math.round((summary[cat].total / sum) * 100) : 0;
  const node = blockView(cat, summary);
  node.removeAttribute('role');
  node.removeAttribute('tabindex');
  node.removeAttribute('title');
  node.append(el('p', { class: 'block-share' }, `${SIDE_LABEL[side]}合計 ${yen(sum)} 円のうち ${share}%`));
  $('#block-dialog-body').replaceChildren(node);
  blockDialog.showModal();
}

function renderAccountMaster() {
  $('#account-list').replaceChildren(...CATEGORIES.map((c) => {
    const rows = accountsIn(c.key);
    return el('section', { class: 'cat-section' },
      el('h3', {}, badge({ name: c.label, category: c.key }),
        el('small', {}, `${c.statement}・増加は${SIDE_LABEL[c.home]}・${rows.length}科目`)),
      el('ol', { class: 'account-rows' }, rows.map((a, i) => {
        const used = isUsed(a.id);
        return el('li', { class: 'account-row' },
          el('span', { class: 'ord' }, String(a.order)),
          badge(a),
          el('input', { type: 'text', value: a.name, 'aria-label': '科目名', dataset: { action: 'rename', id: a.id } }),
          el('span', { class: 'ops' },
            el('button', { class: 'icon-btn', type: 'button', title: '上へ', disabled: i === 0, dataset: { action: 'move-up', id: a.id } }, '↑'),
            el('button', { class: 'icon-btn', type: 'button', title: '下へ', disabled: i === rows.length - 1, dataset: { action: 'move-down', id: a.id } }, '↓'),
            el('button', {
              class: 'icon-btn danger', type: 'button', disabled: used,
              title: used ? '仕訳で使用中のため削除できません' : '削除',
              dataset: { action: 'delete-account', id: a.id },
            }, '削除'),
          ),
        );
      })),
    );
  }));
}

// Every state change ends in render(), so persisting here covers all of them.
function render() {
  saveData();
  renderTabs();
  renderJournalForm();
  renderPreview();
  renderJournalList();
  renderBalance();
  renderAccountMaster();
}

// ---------- Actions ----------

const actions = {
  'edit-journal': (id) => {
    const j = journalById(id);
    state.editingId = id;
    journalForm.debit.value = j.debitAccountId;
    journalForm.credit.value = j.creditAccountId;
    journalForm.amount.value = j.amount;
    journalForm.description.value = j.description;
    journalForm.amount.focus();
  },
  'cancel-edit': () => resetJournalForm(),
  'reset-all': () => {
    if (!window.confirm('仕訳と勘定科目をすべて初期状態に戻します。よろしいですか？')) return;
    resetJournalForm();
    Object.assign(state, freshData());
  },
  'delete-journal': (id) => {
    if (id === state.editingId) resetJournalForm();
    state.journals = state.journals.filter((j) => j.id !== id);
  },
  'delete-account': (id) => {
    const acc = accountById(id);
    if (!acc || isUsed(id)) return;
    state.accounts = state.accounts.filter((a) => a.id !== id);
    renumber(acc.category);
  },
  'move-up': (id) => move(id, -1),
  'move-down': (id) => move(id, 1),
};

function move(id, delta) {
  const acc = accountById(id);
  const rows = accountsIn(acc.category);
  const neighbor = rows[rows.indexOf(acc) + delta];
  if (!neighbor) return;
  [acc.order, neighbor.order] = [neighbor.order, acc.order];
}

function showFormError(msg) {
  const p = $('#form-error');
  p.textContent = msg;
  p.hidden = !msg;
}

// ---------- Wiring ----------

document.addEventListener('click', (e) => {
  const tab = e.target.closest('.tab');
  if (tab) { state.tab = tab.dataset.tab; render(); return; }
  if (e.target.closest('[data-action="close-dialog"]') || e.target === blockDialog) { blockDialog.close(); return; }
  const btn = e.target.closest('button[data-action]');
  if (btn && actions[btn.dataset.action]) {
    showFormError('');
    actions[btn.dataset.action](btn.dataset.id);
    render();
    return;
  }
  const block = e.target.closest('#balance [data-block]');
  if (block) openBlockDialog(block.dataset.block);
});

document.addEventListener('keydown', (e) => {
  const block = e.target.closest?.('#balance [data-block]');
  if (block && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openBlockDialog(block.dataset.block); }
});

document.addEventListener('change', (e) => {
  const input = e.target.closest('input[data-action="rename"]');
  if (!input) return;
  const name = input.value.trim();
  if (name) accountById(input.dataset.id).name = name;
  render();
});

journalForm.addEventListener('input', (e) => {
  if (e.target.tagName === 'SELECT') renderPreview();
  showFormError('');
});

journalForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = journalForm;
  const amount = Number(f.amount.value);
  if (!f.debit.value || !f.credit.value) return showFormError('借方・貸方の科目を選択してください');
  if (f.debit.value === f.credit.value) return showFormError('借方と貸方に同じ科目は指定できません');
  if (!Number.isInteger(amount) || amount < 1) return showFormError('金額は1以上の整数で入力してください');
  const fields = {
    debitAccountId: f.debit.value,
    creditAccountId: f.credit.value,
    amount,
    description: f.description.value.trim(),
  };
  const editing = journalById(state.editingId);
  if (editing) {
    Object.assign(editing, fields);
    resetJournalForm();
  } else {
    state.journals.push({ id: nextId('jrn'), ...fields });
    // Keep the chosen accounts so a run of similar entries needs only a new amount.
    f.amount.value = '';
    f.description.value = '';
  }
  render();
  f.amount.focus();
});

accountForm.category.replaceChildren(...CATEGORIES.map((c) => el('option', { value: c.key }, c.label)));
accountForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = accountForm.elements.name.value.trim();
  if (!name) return;
  const category = accountForm.category.value;
  const maxOrder = Math.max(0, ...accountsIn(category).map((a) => a.order));
  state.accounts.push({ id: nextId('acc'), name, category, order: maxOrder + 1 });
  accountForm.elements.name.value = '';
  render();
});

render();
