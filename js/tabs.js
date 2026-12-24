// The Club, Table, Fixtures and Squad tabs.
const $ = (id) => document.getElementById(id);
const TABS = ['club', 'table', 'fixtures', 'squad'];

let current = 'club';

// Shows a tab, or hides them all while a match is on.
export function showTab(tab = current) {
  current = tab;
  for (const name of TABS) $(name).hidden = name !== tab;
  for (const button of $('tabs').querySelectorAll('button')) {
    if (button.dataset.tab === tab) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  $('content').scrollTo(0, 0);
}

export function hideTabs() {
  for (const name of [...TABS, 'tabs']) $(name).hidden = true;
}

export function startTabs() {
  $('tabs').addEventListener('click', (event) => {
    const tab = event.target.closest('button')?.dataset.tab;
    if (tab) showTab(tab);
  });
}
