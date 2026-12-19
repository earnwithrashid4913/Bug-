import { FOOTER } from './brand.js';
import {
  themeBox,
  themeError as themeErrorBox,
  themeList as themeListBox,
  themeFields as themeFieldsBox,
  themeUsage as themeUsageBox,
  normalizeThemeText,
} from './theme.js';

export function buildMsg(title, lines = [], footer = FOOTER) {
  return normalizeThemeText(themeBox(title, lines, { footer }));
}

export function buildLine(msg, footer = FOOTER) {
  return normalizeThemeText(themeBox('NOTICE', [msg], { footer }));
}

export function buildError(title, err, footer = FOOTER) {
  return normalizeThemeText(themeErrorBox(`${String(title || 'ANIME-MD').toUpperCase()} ERROR`, err, { footer }));
}

export function buildList(title, items = [], footer = FOOTER) {
  return normalizeThemeText(themeListBox(title, items, { footer }));
}

export function buildField(title, fields = {}, footer = FOOTER) {
  return normalizeThemeText(themeFieldsBox(title, fields, { footer }));
}

export function buildUsage(cmd, usage, example, footer = FOOTER) {
  return normalizeThemeText(themeUsageBox(cmd, usage, example, { footer }));
}
