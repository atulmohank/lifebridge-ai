import { createContext, useContext } from 'react';
import type { UiLanguage } from '../../shared/schema';
import { STRINGS, type Strings } from './strings';

export const LanguageContext = createContext<UiLanguage>('en');

export function useStrings(): Strings {
  return STRINGS[useContext(LanguageContext)];
}

export function useLanguage(): UiLanguage {
  return useContext(LanguageContext);
}
