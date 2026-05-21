import React, { useState, useRef } from 'react';
import { StyleSheet, View, Text, Switch, Animated, PanResponder } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useWebSocket } from '../hooks/useWebSocket';

export default function HomeScreen() {
  const { baglantiDurumu, veriGonder } = useWebSocket('-----', '81');
  
  const [isManual, setIsManual] = useState(false);
  const isManualRef = useRef(false); 
  const pan = useRef(new Animated.ValueXY()).current;
  const lastSendTime = useRef(0);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (e, gestureState) => {
        if (!isManualRef.current) return; 

        const { dx, dy } = gestureState;
        const limit = 100; 
        const distance = Math.sqrt(dx * dx + dy * dy);

        let cappedDx = dx;
        let cappedDy = dy;

        if (distance > limit) {
          cappedDx = (dx / distance) * limit;
          cappedDy = (dy / distance) * limit;
        }

        pan.setValue({ x: cappedDx, y: cappedDy });

        const suan = Date.now();
        if (suan - lastSendTime.current > 100) {
          
          let hiz = Math.round((Math.abs(cappedDy) / limit) * 100);
          let yon = cappedDy < 0 ? 1 : -1; 
          let aci = Math.round(90 + (cappedDx / limit) * 45);

          if (hiz < 15) hiz = 0; 

          veriGonder({
            komut: 'MANUAL_CONTROL',
            hiz: hiz,
            yon: yon,
            aci: aci
          });
          
          lastSendTime.current = suan;
        }
      },
      onPanResponderRelease: () => {
        if (!isManualRef.current) return; 
        
        Animated.spring(pan, {
          toValue: { x: 0, y: 0 },
          useNativeDriver: false,
          friction: 5
        }).start();

        veriGonder({
          komut: 'MANUAL_CONTROL',
          hiz: 0,
          yon: 1,
          aci: 90
        });
      }
    })
  ).current;

  const toggleSwitch = (value: boolean) => {
    setIsManual(value);
    isManualRef.current = value; 

    if (!value) {
      veriGonder({ komut: 'MANUAL_CONTROL', hiz: 0, yon: 1, aci: 90 });
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.headerContainer}>
        <Text style={styles.signatureText}>Ayberk Design</Text>
        <View style={[styles.statusDot, { backgroundColor: baglantiDurumu.includes('Bağlandı') ? '#00E676' : '#F44336' }]} />
      </View>

      <View style={styles.content}>
        <View style={styles.switchContainer}>
          <Text style={styles.modeTitle}>
            {isManual ? "🎮 Manuel Sürüş Aktif" : "🤖 Otonom Sürüşe Hazır"}
          </Text>
          <Text style={styles.modeSubTitle}>
            {isManual ? "Otonom görevler devre dışı bırakıldı." : "Araç MapScreen'den gelecek görevleri bekliyor."}
          </Text>
          
          <Switch
            trackColor={{ false: "#333", true: "#1EB1FC" }}
            thumbColor={isManual ? "#fff" : "#888"}
            ios_backgroundColor="#333"
            onValueChange={toggleSwitch}
            value={isManual}
            style={{ transform: [{ scaleX: 1.5 }, { scaleY: 1.5 }], marginTop: 20 }}
          />
        </View>

        <View style={[styles.joystickWrapper, !isManual && styles.joystickDisabled]}>
          <View style={styles.joystickBase}>
            <Animated.View
              {...panResponder.panHandlers}
              style={[
                styles.joystickKnob,
                { transform: [{ translateX: pan.x }, { translateY: pan.y }] }
              ]}
            />
          </View>
          <Text style={styles.joystickHint}>
            {isManual ? "Yönlendirmek için sürükle" : "Kullanmak için Manuel Modu aktifleştir"}
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A' },
  headerContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 20, borderBottomWidth: 1, borderBottomColor: '#222' },
  signatureText: { color: '#E0E0E0', fontSize: 28, fontWeight: '300', letterSpacing: 4, textTransform: 'uppercase' },
  statusDot: { width: 10, height: 10, borderRadius: 5, position: 'absolute', right: 30 },
  content: { flex: 1, justifyContent: 'space-around', alignItems: 'center', padding: 20 },
  switchContainer: { alignItems: 'center', backgroundColor: '#151515', padding: 30, borderRadius: 20, width: '100%', borderWidth: 1, borderColor: '#333' },
  modeTitle: { color: '#FFF', fontSize: 22, fontWeight: 'bold', marginBottom: 8 },
  modeSubTitle: { color: '#888', fontSize: 14, textAlign: 'center', marginBottom: 10 },
  joystickWrapper: { alignItems: 'center', justifyContent: 'center', marginTop: 40 },
  joystickDisabled: { opacity: 0.3 },
  joystickBase: { width: 200, height: 200, borderRadius: 100, backgroundColor: '#1E1E1E', borderWidth: 2, borderColor: '#333', justifyContent: 'center', alignItems: 'center' },
  joystickKnob: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#1EB1FC', elevation: 10, shadowColor: '#1EB1FC', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.6, shadowRadius: 10 },
  joystickHint: { color: '#666', marginTop: 30, fontSize: 14, fontStyle: 'italic' }
});