// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import i18next from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import resourcesToBackend from 'i18next-resources-to-backend';
import { initReactI18next } from 'react-i18next/initReactI18next';
import { fallbackLng, languages, defaultNS } from './i18n.config';
const runsOnServerSide = typeof window === 'undefined';

i18next
  .use(initReactI18next)
  .use(LanguageDetector)
  .use(
    resourcesToBackend((language: any, namespace: any) => {
      return import(`./locales/${language}/${namespace}.json`);
    })
  )
  .init({
    supportedLngs: languages,
    fallbackLng,
    // Pin the language: no cookie/header detection, no user-selectable locale.
    lng: fallbackLng,
    fallbackNS: defaultNS,
    defaultNS,
    preload: runsOnServerSide ? languages : [],
  });

export default i18next;
