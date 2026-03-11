import MotivationScreen from "./screens/MotivationScreen";
import SplashScreen from "./screens/SplashScreen";

import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

const Stack = createNativeStackNavigator();

export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Splash" component={SplashScreen} />
        <Stack.Screen name="Motivation" component={MotivationScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
