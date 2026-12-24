// Naming the club, the first time and whenever the player wants to change it.
import { MAX_NAME_LENGTH, tidyName } from './engine/names.js';
import { protectStorage } from './engine/store.js';

const $ = (id) => document.getElementById(id);

export async function startClub(store) {
  let name = await store.getSetting('club-name');

  function show(naming) {
    $('naming').hidden = !naming;
    $('home').hidden = naming;
    $('tabs').hidden = naming;
    $('cancel-name').hidden = !name;
    $('name-error').textContent = '';
    $('club-name').textContent = name ?? '';
    for (const node of document.querySelectorAll('.own-club')) node.textContent = name ?? '';
    $('name-title').textContent = name ? 'Rename your club' : 'Name your club';
    $('save-name').textContent = name ? 'Save name' : 'Start the club';
    $('name-input').value = name ?? '';
  }

  $('name-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const typed = tidyName($('name-input').value);
    if (!typed) {
      $('name-error').textContent = `Type a name of up to ${MAX_NAME_LENGTH} characters.`;
      return;
    }
    try {
      await store.setSetting('club-name', typed);
    } catch {
      $('name-error').textContent = "That didn't save. Try again.";
      return;
    }
    name = typed;
    protectStorage();
    show(false);
  });
  $('rename').addEventListener('click', () => show(true));
  $('cancel-name').addEventListener('click', () => show(false));

  // iPhones can leave the page shifted after the keyboard closes.
  $('name-input').addEventListener('blur', () => scrollTo(0, 0));

  async function refresh() {
    name = await store.getSetting('club-name');
    show(!name);
  }

  show(!name);
  return { refresh };
}
