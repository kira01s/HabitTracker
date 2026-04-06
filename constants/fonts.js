import { useLanguage } from "../context/LanguageContext";

/**
 * Returns font family names based on current app language.
 * Quicksand for EN/RO (full Latin Extended support).
 * Nunito for RU (Cyrillic support).
 */
export function useFontFamily() {
  const { language } = useLanguage();
  const isRu = language === "ru";
  return {
    bold: isRu ? "Nunito_700Bold" : "Quicksand_700Bold",
    semi: isRu ? "Nunito_600SemiBold" : "Quicksand_600SemiBold",
  };
}
