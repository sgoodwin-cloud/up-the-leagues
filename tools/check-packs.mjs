// Checks every question pack. Run with: npm run check
// Errors fail the check. Warnings are worth a look but don't block anything.
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const GROUPS = ['school', 'football'];

const isText = (value) => typeof value === 'string' && value.trim() !== '';

function isRealDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function checkWording(item, label, errors) {
  if (!isText(item.question)) errors.push(`${label}: missing question`);
  if (!isText(item.explanation)) errors.push(`${label}: missing explanation`);

  const options = item.options;
  if (!Array.isArray(options) || options.length < 2 || options.length > 4) {
    errors.push(`${label}: needs between 2 and 4 options`);
    return;
  }
  if (!options.every(isText)) {
    errors.push(`${label}: every option must be text`);
    return;
  }
  if (new Set(options.map((option) => option.trim())).size !== options.length) {
    errors.push(`${label}: repeated option`);
  }
  if (!options.includes(item.answer)) {
    errors.push(`${label}: answer "${item.answer}" is not one of the options`);
  }
}

// packs is a list of { file, questions }. index is the contents of index.json.
export function checkPacks(index, packs, today) {
  const errors = [];
  const warnings = [];
  const seenIds = new Map();
  const listed = new Map();

  for (const entry of index) {
    if (listed.has(entry.file)) errors.push(`index.json: ${entry.file} is listed twice`);
    listed.set(entry.file, entry);
    if (!GROUPS.includes(entry.group)) {
      errors.push(`index.json: ${entry.file} has an unknown group "${entry.group}"`);
    }
    if (!Number.isInteger(entry.level) || entry.level < 1 || entry.level > 10) {
      errors.push(`index.json: ${entry.file} needs a level from 1 to 10`);
    }
    if (entry.file !== `${entry.subject}-level-${entry.level}.json`) {
      errors.push(`index.json: ${entry.file} doesn't match its subject and level`);
    }
    if (!packs.some((pack) => pack.file === entry.file)) {
      errors.push(`index.json: ${entry.file} is listed but doesn't exist`);
    }
  }

  for (const { file, questions } of packs) {
    const entry = listed.get(file);
    if (!entry) {
      errors.push(`${file}: not listed in index.json`);
    }
    if (!Array.isArray(questions)) {
      errors.push(`${file}: must be a list of questions`);
      continue;
    }
    if (entry && entry.count !== questions.length) {
      errors.push(`${file}: index.json says ${entry.count} questions, found ${questions.length}`);
    }

    questions.forEach((question, position) => {
      const label = question.id ?? `${file} question ${position + 1}`;

      if (!isText(question.id)) {
        errors.push(`${label}: missing ID`);
      } else if (seenIds.has(question.id)) {
        errors.push(`${label}: duplicate ID, in ${seenIds.get(question.id)} and ${file}`);
      } else {
        seenIds.set(question.id, file);
      }

      if (entry) {
        if (question.subject !== entry.subject) errors.push(`${label}: wrong subject for ${file}`);
        if (question.level !== entry.level) errors.push(`${label}: wrong level for ${file}`);
        const pattern = new RegExp(`^${entry.subject}-l${entry.level}-\\d{3}$`);
        if (isText(question.id) && !pattern.test(question.id)) {
          errors.push(`${label}: ID should look like ${entry.subject}-l${entry.level}-001`);
        }
      }
      if (!isText(question.topic)) errors.push(`${label}: missing topic`);
      if (question.hint != null && !isText(question.hint)) errors.push(`${label}: empty hint`);

      checkWording(question, label, errors);

      if (question.variant != null) {
        checkWording(question.variant, `${label} variant`, errors);
        if (question.variant.answer === question.answer) {
          warnings.push(`${label}: the variant has the same answer as the original`);
        }
      }

      if (question.checkBy != null) {
        if (!isText(question.checkBy) || !isRealDate(question.checkBy)) {
          errors.push(`${label}: checkBy must be a date like 2027-06-30`);
        } else if (question.checkBy < today) {
          warnings.push(`${label}: checkBy has passed, so it won't appear until it's reviewed`);
        }
      }
    });
  }

  return { errors, warnings, total: seenIds.size };
}

function main() {
  const folder = resolve(fileURLToPath(import.meta.url), '../../packs');
  const read = (file) => {
    try {
      return JSON.parse(readFileSync(join(folder, file), 'utf8'));
    } catch (error) {
      console.error(`Error: ${file}: ${error.message}`);
      process.exit(1);
    }
  };
  const packs = readdirSync(folder)
    .filter((file) => file.endsWith('.json') && file !== 'index.json')
    .map((file) => ({ file, questions: read(file) }));
  const today = new Date().toISOString().slice(0, 10);
  const { errors, warnings, total } = checkPacks(read('index.json'), packs, today);

  for (const warning of warnings) console.log(`Warning: ${warning}`);
  for (const error of errors) console.error(`Error: ${error}`);
  if (errors.length) {
    console.error(`\n${errors.length} problem(s) to fix in the packs.`);
    process.exit(1);
  }
  console.log(`${total} questions in ${packs.length} packs, all fine.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
