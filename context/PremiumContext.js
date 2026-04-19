import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

const PremiumContext = createContext({ isPremium: false, setPremium: () => {} });

export function PremiumProvider({ children }) {
  const [isPremium, setIsPremium] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem("isPremium")
      .then((val) => { if (val === "true") setIsPremium(true); })
      .catch(() => {});
  }, []);

  const setPremium = useCallback(async (value) => {
    setIsPremium(value);
    await AsyncStorage.setItem("isPremium", value ? "true" : "false");
  }, []);

  return (
    <PremiumContext.Provider value={{ isPremium, setPremium }}>
      {children}
    </PremiumContext.Provider>
  );
}

export const usePremium = () => useContext(PremiumContext);
