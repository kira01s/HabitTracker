import { useLanguage } from "../context/LanguageContext";

// Font options (swap the active line to change app-wide font):
// EN/RO:  "Quicksand_700Bold" / "Quicksand_600SemiBold"  — rotunjit, bubbly
//         "Poppins_700Bold"   / "Poppins_600SemiBold"    — geometric, curat ✓ ACTIV
// RU:     always Nunito (Cyrillic support)

export function useFontFamily() {
  const { language } = useLanguage();
  const isRu = language === "ru";
  return {
    bold: isRu ? "Nunito_700Bold" : "Poppins_700Bold",
    semi: isRu ? "Nunito_600SemiBold" : "Poppins_600SemiBold",
  };
}
