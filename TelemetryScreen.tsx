import React, { useState, useEffect } from 'react';
import { StyleSheet, View, Text, SafeAreaView, ScrollView, TouchableOpacity, Alert } from 'react-native';
import Slider from '@react-native-community/slider';
import { useWebSocket } from '../hooks/useWebSocket'; 

export default function TelemetryScreen() {
  const { baglantiDurumu, gelenVeri, veriGonder } = useWebSocket('---', '81');

  const [telemetry, setTelemetry] = useState({ lat: 0, lng: 0, heading: 0, satellites: 0, speed: 0, calibStatus: 0 });
  const [pid, setPid] = useState({ kp: 1.5, ki: 0.0, kd: 0.5 }); 

  useEffect(() => {
    if (gelenVeri) {
      try {
        const parcalar = gelenVeri.split(',');
        if (parcalar.length === 6) {
          setTelemetry({
            lat: parseFloat(parcalar[0]),
            lng: parseFloat(parcalar[1]),
            heading: parseFloat(parcalar[2]),
            satellites: parseInt(parcalar[3], 10),
            speed: parseFloat(parcalar[4]),
            calibStatus: parseInt(parcalar[5], 10) 
          });
        }
      } catch (error) {
        console.log("Telemetri okuma hatası", error);
      }
    }
  }, [gelenVeri]);

  const sendPIDToCar = () => {
    veriGonder({ komut: 'SET_PID', kp: pid.kp, ki: pid.ki, kd: pid.kd });
    Alert.alert("PID Güncellendi", "Yeni katsayılar araca başarıyla iletildi.");
  };

  const resetCompass = () => {
    veriGonder({ komut: 'CALIBRATE_MPU' });
    Alert.alert("Yön Sıfırlandı", "Arabanın şu an baktığı yön 0° (İleri) olarak kaydedildi.");
  };

  const getCalibText = (status: number) => {
    if (status === 3) return { text: "Kusursuz (3/3)", color: "#00E676" };
    if (status === 2) return { text: "İyi (2/3)", color: "#8BC34A" };
    if (status === 1) return { text: "Filtreli (1/3) - Kararlı", color: "#FFEB3B" };
    return { text: "Kalibre Edilmemiş (0/3)", color: "#F44336" };
  };

  const calibInfo = getCalibText(telemetry.calibStatus);

  return (
    <SafeAreaView style={styles.container}>
      <View style={[styles.headerStatus, { backgroundColor: baglantiDurumu.includes('Bağlandı') ? '#1b5e20' : '#b71c1c' }]}>
        <Text style={styles.headerStatusText}>Ağ Durumu: {baglantiDurumu}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        
        <View style={styles.card}>
          <Text style={styles.cardTitle}>📊 Anlık Sistem Durumu</Text>
          
          <View style={styles.digitalCompassContainer}>
            <Text style={styles.digitalCompassLabel}>MEVCUT ROTA AÇISI</Text>
            <Text style={styles.digitalCompassDegree}>{telemetry.heading.toFixed(1)}°</Text>
          </View>

          <View style={[styles.calibBadge, { borderColor: calibInfo.color }]}>
            <Text style={[styles.calibBadgeText, { color: calibInfo.color }]}>
              BNO055 Durumu: {calibInfo.text}
            </Text>
          </View>

          <TouchableOpacity style={[styles.button, { backgroundColor: '#1976D2', marginTop: 15 }]} onPress={resetCompass}>
            <Text style={styles.buttonText}>🧭 Yönü Sıfırla (0° Yap)</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>🛰️ Canlı Veri Akışı</Text>
          <View style={styles.dataRow}><Text style={styles.dataLabel}>Hız (GPS):</Text><Text style={styles.dataValue}>{telemetry.speed.toFixed(1)} km/h</Text></View>
          <View style={styles.dataRow}><Text style={styles.dataLabel}>Uydu Bağlantısı:</Text><Text style={styles.dataValue}>{telemetry.satellites} Uydu</Text></View>
          <View style={styles.dataRow}><Text style={styles.dataLabel}>Enlem (Lat):</Text><Text style={styles.dataValue}>{telemetry.lat.toFixed(6)}</Text></View>
          <View style={styles.dataRow}><Text style={styles.dataLabel}>Boylam (Lng):</Text><Text style={styles.dataValue}>{telemetry.lng.toFixed(6)}</Text></View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>🎛️ Dinamik PID Ayarı</Text>
          <Text style={styles.pidLabel}>Kp: {pid.kp.toFixed(2)}</Text>
          <Slider style={styles.slider} minimumValue={0} maximumValue={3} step={0.05} value={pid.kp} onValueChange={(val) => setPid({...pid, kp: val})} minimumTrackTintColor="#1EB1FC" />
          <Text style={styles.pidLabel}>Ki: {pid.ki.toFixed(2)}</Text>
          <Slider style={styles.slider} minimumValue={0} maximumValue={0.5} step={0.01} value={pid.ki} onValueChange={(val) => setPid({...pid, ki: val})} minimumTrackTintColor="#4CAF50" />
          <Text style={styles.pidLabel}>Kd: {pid.kd.toFixed(2)}</Text>
          <Slider style={styles.slider} minimumValue={0} maximumValue={1} step={0.01} value={pid.kd} onValueChange={(val) => setPid({...pid, kd: val})} minimumTrackTintColor="#FF9800" />
          <TouchableOpacity style={styles.button} onPress={sendPIDToCar}>
            <Text style={styles.buttonText}>PID'yi Araca Gönder</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212' },
  headerStatus: { padding: 10, alignItems: 'center' },
  headerStatusText: { color: 'white', fontWeight: 'bold' },
  scrollContent: { padding: 20 },
  card: { backgroundColor: '#1e1e1e', padding: 20, borderRadius: 15, marginBottom: 20, borderWidth: 1, borderColor: '#333', elevation: 5 },
  cardTitle: { color: '#fff', fontSize: 18, fontWeight: 'bold', marginBottom: 15 },
  dataRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#2c2c2c' },
  dataLabel: { color: '#bbb', fontSize: 16 },
  dataValue: { color: '#1EB1FC', fontSize: 16, fontWeight: 'bold' },
  pidLabel: { color: '#ddd', fontSize: 15, marginTop: 10, fontWeight: '600' },
  slider: { width: '100%', height: 40, marginBottom: 10 },
  button: { backgroundColor: '#FF5722', paddingVertical: 12, borderRadius: 8, marginTop: 10, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  digitalCompassContainer: { alignItems: 'center', marginVertical: 15, backgroundColor: '#121212', padding: 20, borderRadius: 10, borderWidth: 1, borderColor: '#222' },
  digitalCompassLabel: { color: '#888', fontSize: 12, fontWeight: 'bold', letterSpacing: 1 },
  digitalCompassDegree: { color: '#00E676', fontSize: 48, fontWeight: 'bold', marginTop: 5 },
  calibBadge: { marginTop: 15, paddingVertical: 8, paddingHorizontal: 15, borderRadius: 20, borderWidth: 1, backgroundColor: 'rgba(0,0,0,0.2)', alignItems: 'center', alignSelf: 'center' },
  calibBadgeText: { fontSize: 13, fontWeight: 'bold', textAlign: 'center' }
});