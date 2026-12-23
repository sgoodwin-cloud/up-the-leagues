// Loads the question packs.
const FOLDER = new URL('../packs/', import.meta.url);

async function loadJson(file) {
  const response = await fetch(new URL(file, FOLDER));
  if (!response.ok) throw new Error(`Could not load ${file}: ${response.status}`);
  return response.json();
}

// Every question from every pack, in one list, each marked school or football.
export async function loadQuestions() {
  const index = await loadJson('index.json');
  const packs = await Promise.all(index.map(async ({ file, group }) =>
    (await loadJson(file)).map((question) => ({ ...question, group }))));
  return packs.flat();
}
