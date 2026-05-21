import React, { useState } from 'react';
import { StyleSheet, Text, View, SafeAreaView, TouchableOpacity, Switch } from 'react-native';
import Slider from '@react-native-community/slider';
import { useWebSocket } from '../hooks/useWebSocket';

export default function ManualScreen() {
  const { veriGonder } = useWebSocket('---', '81');

  const [speed, setSpeed] = useState(0);
  const [angle, setAngle] = useState(90);
  const [direction, setDirection] = useState(1); 
  const [isActive, setIsActive] = useState(false); 

  const onSpeedScroll = (val: number) => setSpeed(Math.round(val));
  const onAngleScroll = (val: number) => setAngle(Math.round(val));

  const sendManualCommand = (hiz: number, yon: number, aci: number) => {
    veriGonder({
      komut: isActive ? 'MANUAL_CONTROL' : 'SET_OTONOM_SPEED',
      hiz: hiz, 
      yon: yon,
      aci: aci
    });
  };

  const handleDirection = (newDir: number) => {
    setDirection(newDir);
    sendManualCommand(speed, newDir, angle);
  };

  const stopCar = () => {
    setSpeed(0);
    setAngle(90);
    veriGonder({ komut: 'MANUAL_CONTROL', hiz: 0, yon: direction, aci: 90 });
  };

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.header}>🎮 Manuel Sürüş Merkezi</Text>

      <View style={styles.switchBox}>
        <Text style={styles.switchLabel}>{isActive ? "🔴 CANLI SÜRÜŞ AKTİF" : "⚪ PASİF (OTONOM HIZ AYARI)"}</Text>
        <Switch 
          value={isActive} 
          onValueChange={(val) => {
            setIsActive(val);
            if(!val) veriGonder({ komut: 'MANUAL_CONTROL', hiz: 0, yon: direction, aci: angle });
          }}
          trackColor={{ false: "#767577", true: "#4CAF50" }}
          thumbColor={"#f4f3f4"}
        />
      </View>

      <View style={styles.directionBox}>
        <TouchableOpacity style={[styles.dirBtn, direction === 1 && styles.dirBtnActive]} onPress={() => handleDirection(1)}>
          <Text style={styles.dirBtnText}>İLERİ VİTES</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.dirBtn, direction === -1 && styles.dirBtnActiveReverse]} onPress={() => handleDirection(-1)}>
          <Text style={styles.dirBtnText}>GERİ VİTES</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.controlBox}>
        <Text style={styles.label}>Gaz / Motor Hızı: %{speed}</Text>
        <Slider
          style={styles.slider}
          minimumValue={0}
          maximumValue={100} 
          value={speed}
          onValueChange={onSpeedScroll}
          onSlidingComplete={(val) => sendManualCommand(Math.round(val), direction, angle)}
          minimumTrackTintColor={isActive ? "#F44336" : "#1EB1FC"}
          thumbTintColor={isActive ? "#F44336" : "#1EB1FC"}
        />
        <Text style={styles.hint}>
          {isActive ? "Dikkat: Slider değiştikçe motorlar döner!" : "Sadece otonom görev için % hız sınırı ayarlanır."}
        </Text>
      </View>

      <View style={styles.controlBox}>
        <Text style={styles.label}>Direksiyon Açısı: {angle}°</Text>
        <Slider
          style={styles.slider}
          minimumValue={45}
          maximumValue={135}
          value={angle}
          onValueChange={onAngleScroll}
          onSlidingComplete={(val) => sendManualCommand(speed, direction, Math.round(val))}
          minimumTrackTintColor="#FF5722"
          thumbTintColor="#FF5722"
        />
      </View>

      <TouchableOpacity style={styles.stopButton} onPress={stopCar}>
        <Text style={styles.stopButtonText}>🛑 ACİL FREN & MERKEZLE</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212', justifyContent: 'center', padding: 20 },
  header: { fontSize: 24, fontWeight: 'bold', textAlign: 'center', marginBottom: 20, color: '#ffffff' },
  switchBox: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#1e1e1e', padding: 20, borderRadius: 15, marginBottom: 20, borderWidth: 1, borderColor: '#333' },
  switchLabel: { color: '#fff', fontSize: 15, fontWeight: 'bold' },
  directionBox: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  dirBtn: { flex: 1, backgroundColor: '#333', padding: 15, borderRadius: 10, marginHorizontal: 5, alignItems: 'center' },
  dirBtnActive: { backgroundColor: '#4CAF50' },
  dirBtnActiveReverse: { backgroundColor: '#F44336' },
  dirBtnText: { color: '#fff', fontWeight: 'bold' },
  controlBox: { backgroundColor: '#1e1e1e', padding: 25, borderRadius: 15, marginBottom: 20, borderWidth: 1, borderColor: '#333' },
  label: { fontSize: 18, fontWeight: '600', marginBottom: 15, color: '#ffffff' },
  slider: { width: '100%', height: 40 },
  hint: { color: '#888', textAlign: 'center', marginTop: 10, fontSize: 12, fontStyle: 'italic' },
  stopButton: { backgroundColor: '#b71c1c', padding: 20, borderRadius: 15, alignItems: 'center', marginTop: 5 },
  stopButtonText: { color: '#fff', fontSize: 18, fontWeight: 'bold' }
});