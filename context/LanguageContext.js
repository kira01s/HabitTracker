import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext, useEffect, useState } from "react";
import en from "../locales/en";
import ro from "../locales/ro";
import ru from "../locales/ru";

const TRANSLATIONS = { en, ro, ru };
const STORAGE_KEY = "appLanguage";

const LanguageContext = createContext(undefined);

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState("en");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((val) => {
        if (val && TRANSLATIONS[val]) setLanguageState(val);
      })
      .finally(() => setLoaded(true));
  }, []);

  const setLanguage = async (code) => {
    setLanguageState(code);
    await AsyncStorage.setItem(STORAGE_KEY, code);
  };

  // Translation function
  // t("key") → string
  // t("key", { name: "John" }) → string with interpolation
  const t = (key, vars) => {
    const translations = TRANSLATIONS[language] || TRANSLATIONS.en;
    // Pluralization: if n === 1 and a _one variant exists, use it
    const pluralKey = vars?.n === 1 ? key + "_one" : null;
    let text = (pluralKey && (translations[pluralKey] ?? TRANSLATIONS.en[pluralKey]))
      || (translations[key] ?? TRANSLATIONS.en[key] ?? key);
    if (vars && typeof text === "string") {
      Object.entries(vars).forEach(([k, v]) => {
        text = text.replace(new RegExp(`{{${k}}}`, "g"), String(v));
      });
    }
    return text;
  };

  // When Russian is active, fall back to system font (SF Pro / Roboto)
  // which has full Cyrillic support. For EN/RO, use the custom branded fonts.
  const fonts = language === "ru"
    ? { regular: undefined, semiBold: undefined, bold: undefined, title: undefined }
    : {
        regular: "Nunito_400Regular",
        semiBold: "Nunito_600SemiBold",
        bold: "Nunito_700Bold",
        title: "Fredoka_700Bold",
      };

  if (!loaded) return null;

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, fonts }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used inside LanguageProvider");
  return ctx;
}
