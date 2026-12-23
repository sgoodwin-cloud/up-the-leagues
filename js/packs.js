// Loads the question packs.
const FOLDER = new URL('../packs/', import.meta.url);

async function loadJson(file) {
  const response = await fetch(new URL(file, FOLDER));
  if (!response.ok) throw new Error(`Could not load ${file}: ${response.status}`);
  return response.json();
}

export const loadPackIndex = () => loadJson('index.json');
