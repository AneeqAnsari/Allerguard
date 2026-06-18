

import { SplashScreen, Stack, router } from "expo-router";
import { useFonts } from "expo-font";
import { useEffect, useState, createContext } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { supabase } from "@/supabase";
import { AllergenProvider } from "../context/AllergenContext";

import 'react-native-url-polyfill/auto';
import "./globals.css";
import * as Linking from "expo-linking";

// Create a UserContext to share user info globally (optional)
export const UserContext = createContext<{ id: string | null }>({ id: null });

export default function RootLayout() {
  const [fontsLoaded, error] = useFonts({
    "QuickSand-Bold": require("../assets/fonts/Quicksand-Bold.ttf"),
    "QuickSand-Medium": require("../assets/fonts/Quicksand-Medium.ttf"),
    "QuickSand-Regular": require("../assets/fonts/Quicksand-Regular.ttf"),
    "QuickSand-SemiBold": require("../assets/fonts/Quicksand-SemiBold.ttf"),
    "QuickSand-Light": require("../assets/fonts/Quicksand-Light.ttf"),
    "Montserrat-Bold": require("../assets/fonts/Montserrat-Bold.ttf"),
    "Montserrat-Regular": require("../assets/fonts/Montserrat-Regular.ttf"),
    "Montserrat-SemiBold": require("../assets/fonts/Montserrat-SemiBold.ttf"),
    "Montserrat-Medium": require("../assets/fonts/Montserrat-Medium.ttf"),
    "Montserrat-Light": require("../assets/fonts/Montserrat-Light.ttf"),
    "Montserrat-ExtraBold": require("../assets/fonts/Montserrat-ExtraBold.ttf"),
    "Poppins-Bold": require("../assets/fonts/Poppins-Bold.ttf"),
    "Poppins-Regular": require("../assets/fonts/Poppins-Regular.ttf"),
    "Poppins-Medium": require("../assets/fonts/Poppins-Medium.ttf"),
    "Poppins-SemiBold": require("../assets/fonts/Poppins-SemiBold.ttf"),
    "Poppins-Light": require("../assets/fonts/Poppins-Light.ttf"),
  });

  const [userId, setUserId] = useState<string | null>(null);

 

  useEffect(() => {
  const loadSession = async () => {
    const { data } = await supabase.auth.getSession();
    const session = data.session;

    setUserId(session?.user?.id ?? null);
  };

  loadSession();

  const { data: listener } = supabase.auth.onAuthStateChange(
    (_event, session) => {
      setUserId(session?.user?.id ?? null);
    }
  );

  return () => listener.subscription.unsubscribe();
}, []);

  useEffect(() => {
    const handleDeepLink = async (event: any) => {
      const url = event.url;
      console.log("🔗 Received deep link:", url);

      const { data, error } = await supabase.auth.exchangeCodeForSession(url);

      if (error) {
        console.error("Error confirming email:", error.message);
        return;
      }

      console.log("Email confirmed! Redirecting to /home...");
      router.replace("/home");
    };

    const subscription = Linking.addEventListener("url", handleDeepLink);
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (error) throw error;
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded, error]);

  return (
  <UserContext.Provider value={{ id: userId }}>
      <SafeAreaProvider>
        <AllergenProvider>   
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false }} />
        </AllergenProvider>
      </SafeAreaProvider>
    </UserContext.Provider>
  );
}