// src/services/auth.ts
import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import { GoogleAuthProvider, signInWithCredential } from "firebase/auth";
import { auth } from '../firebaseconfig'
import * as AuthSession from 'expo-auth-session';
import { useEffect } from "react";




WebBrowser.maybeCompleteAuthSession();


// const redirectUri = AuthSession.makeRedirectUri({
//   useProxy: true,  // 👈 this forces HTTPS: https://auth.expo.io/...
//   projectNameForProxy: '@sohaiqbal/FRONTEND',
  

// }as any);

export const useGoogleSignIn = () => {

//   useEffect(() => {
//   console.log("Redirect URI is:", redirectUri);
// }, []);
  const [request, response, promptAsync] = Google.useAuthRequest({
    androidClientId: "869298445066-8s8f6qms7ht3tgvpqq4hf0kf5ve5idd0.apps.googleusercontent.com",
    iosClientId: "869298445066-gmonfb0ttl7h1fus87r322s34m9p64j7.apps.googleusercontent.com",
    webClientId: "869298445066-ut7sdm2eut2vfnqkjrj7slrtnlcipu55.apps.googleusercontent.com",
    expoClientId:"869298445066-ut7sdm2eut2vfnqkjrj7slrtnlcipu55.apps.googleusercontent.com",  // 👈 used only in Expo Go
     redirectUri:'https://auth.expo.io/@sohaiqbal/FRONTEND'
  }as any);

  const handleGoogleLogin = async () => {
    const res = await promptAsync();
    if (res?.type === "success" && res.params.id_token) {
      const credential = GoogleAuthProvider.credential(res.params.id_token);
      await signInWithCredential(auth, credential);
    }
  };

  return { handleGoogleLogin, request, response };
};
