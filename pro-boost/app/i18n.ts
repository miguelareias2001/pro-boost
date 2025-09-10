import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import Backend from 'i18next-resources-to-backend';

i18n
  .use(initReactI18next)
  .use(Backend({
    loader: (language: string, namespace: string) =>
      import(`./locales/${language}/${namespace}.json`),
  }))
  .init({
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
  });

export default i18n;
