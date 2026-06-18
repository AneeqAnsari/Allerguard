import { SafeAreaView, TouchableOpacity, Text } from "react-native";
import { SafeAreaView as SafeAreaViewContext } from "react-native-safe-area-context";
import SplashScreen from "./splash";
import 'react-native-url-polyfill/auto'
import { router } from 'expo-router';

export default function Home() {
  return (
    <SafeAreaViewContext style={{ flex: 1, backgroundColor: "white" }}>
      <SplashScreen />

      {/* {__DEV__ && (
        <TouchableOpacity
          onPress={() => router.push('/dev/eval')}
          style={{
            position: 'absolute',
            bottom: 50,
            right: 36,
            backgroundColor: '#1A1A2E',
            paddingHorizontal: 14,
            paddingVertical: 8,
            borderRadius: 20,
            opacity: 0.85,
          }}
        >
          <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>
            🧪 Eval
          </Text>
        </TouchableOpacity>
      )} */}
    </SafeAreaViewContext>
  );
}