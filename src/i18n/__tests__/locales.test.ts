import fs from 'fs';
import path from 'path';
import en from '../locales/en';
import tr from '../locales/tr';

const root = path.join(__dirname, '../../..');
const sources = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith('__')) return [];
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return sources(file);
    return /\.tsx?$/.test(entry.name) ? [file] : [];
  });
const has = (locale: object, key: string) =>
  key.split('.').reduce<any>((node, part) => node?.[part], locale) !== undefined;

const used = new Set(
  [...sources(path.join(root, 'app')), ...sources(path.join(root, 'src'))].flatMap((file) =>
    [...fs.readFileSync(file, 'utf8').matchAll(/\bt\(\s*["']([\w.]+)["']/g)].map((match) => match[1])
  )
);

describe('locales', () => {
  it.each([['en', en], ['tr', tr]])('%s has every text the app asks for', (_name, locale) => {
    expect([...used].filter((key) => !has(locale, key))).toEqual([]);
  });

  it('has no Turkish letters in the English texts', () => {
    expect(JSON.stringify(en)).not.toMatch(/[çğıöşüÇĞİÖŞÜ]/);
  });
});
