import React, { useState, useRef } from "react";
import { View, StyleSheet, TouchableOpacity, ActivityIndicator } from "react-native";
import { Camera, useCameraPermissions } from "expo-camera";
import Modal from "react-native-modal";
import { Ionicons } from "@expo/vector-icons";
import CustomButton from "@/components/CustomButton";

const CameraModal = ({ onClose, onTextExtracted }) => {
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef(null);
  // Workaround TS export typing: coerce Camera to any for JSX usage
  const CameraComp: any = (Camera as any);
  const [loading, setLoading] = useState(false);

  const backendURL = process.env.EXPO_PUBLIC_BACKEND_URL;
  console.log("📡 Backend OCR URL:", backendURL);

  if (!permission?.granted) {
    requestPermission();
  }

  const takePicture = async () => {
    try {
      setLoading(true);

      const photo = await cameraRef.current.takePictureAsync({
        base64: true,
        quality: 0.6,
      });

      if (!photo?.base64) {
        alert("Failed to capture image. Try again.");
        setLoading(false);
        return;
      }

      console.log("📸 Captured image size:", photo.base64.length);

     
      const response = await fetch(`${backendURL}/ocr`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image: `data:image/jpeg;base64,${photo.base64}`,
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        console.error(" OCR API HTTP error:", response.status, errText);
        alert(`OCR failed (${response.status})`);
        return;
      }

      const result = await response.json();
      console.log(" OCR API response:", result);

      const parsedText = result?.text?.trim() || "";
      if (!parsedText) {
        alert("No text detected. Try again with a clearer image.");
      }

      onTextExtracted(parsedText);
      onClose();
    } catch (err) {
      console.error(" OCR fetch error:", err);
      alert("OCR failed: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isVisible={true} onBackdropPress={onClose}>
      <View style={styles.modalContainer}>
        <CameraComp style={styles.camera} ref={cameraRef} />

        {loading ? (
          <ActivityIndicator size="large" color="#3B82F6" style={{ marginTop: 10 }} />
        ) : (
          <>
            <CustomButton
              title="Capture"
              onPress={takePicture}
              variant="green"
              style={{ width: 160, marginTop: 15 }}
            />
            <CustomButton
              title="Close"
              onPress={onClose}
              variant="red"
              style={{ width: 160, marginTop: 10 }}
            />
          </>
        )}
      </View>
    </Modal>
  );
};

export default CameraModal;

const styles = StyleSheet.create({
  modalContainer: {
    backgroundColor: "#000",
    padding: 10,
    borderRadius: 15,
    alignItems: "center",
  },
  camera: {
    width: 280,
    height: 350,
    borderRadius: 12,
    overflow: "hidden",
  },
});