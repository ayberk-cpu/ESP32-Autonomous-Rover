import React, { useState, useEffect } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context'; 
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { useWebSocket } from '../hooks/useWebSocket'; 

export default function MapScreen() {
  const { baglantiDurumu, gelenVeri, veriGonder } = useWebSocket('----', '81');

  const [region, setRegion] = useState({ latitude: 39.9334, longitude: 32.8597, latitudeDelta: 0.005, longitudeDelta: 0.005 });
  
  const [carLocation, setCarLocation] = useState({ 
    latitude: 39.9334, 
    longitude: 32.8597, 
    heading: 0,
    isValidGps: false 
  });
  
  const [waypoints, setWaypoints] = useState<{ latitude: number; longitude: number }[]>([]);
  const [isMissionActive, setIsMissionActive] = useState(false);

  useEffect(() => {
    if (gelenVeri) {
      try {
        const parcalar = gelenVeri.split(',');
        if (parcalar.length === 6) {
          const lat = parseFloat(parcalar[0]);
          const lng = parseFloat(parcalar[1]);
          const heading = parseFloat(parcalar[2]);
          
          if (!isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0) {
            setCarLocation({ latitude: lat, longitude: lng, heading: heading, isValidGps: true });
          } else {
            setCarLocation(prev => ({ ...prev, isValidGps: false }));
          }
        }
      } catch (error) {
        console.log("Harita telemetri okuma hatası", error);
      }
    }
  }, [gelenVeri]);

  const handleMapPress = (e: any) => {
    try {
      if (!e || !e.nativeEvent || !e.nativeEvent.coordinate) return; 
      
      const { latitude, longitude } = e.nativeEvent.coordinate;

      if (waypoints.length >= 20) {
        Alert.alert("Sınır Aşıldı", "Maksimum 20 ara nokta ekleyebilirsiniz.");
        return;
      }

      setWaypoints(prev => [...prev, { latitude, longitude }]);
      setIsMissionActive(false);

      veriGonder({
        komut: 'ADD_WAYPOINT',
        lat: latitude,
        lng: longitude
      });
    } catch (error) {
      console.log("Harita Tiklama Hatasi:", error);
    }
  };

  const clearRoute = () => {
    setWaypoints([]);
    setIsMissionActive(false);
    veriGonder({ komut: 'CLEAR_ROUTE' });
  };

  const startMission = () => {
    if (waypoints.length === 0) {
      Alert.alert("Rota Boş", "Lütfen önce haritaya tıklayarak hedef belirleyin.");
      return;
    }
    setIsMissionActive(true);
    veriGonder({ komut: 'START_MISSION' });
    Alert.alert("Görev Başlatıldı! 🚀", "Araba çizilen rotayı izlemeye başladı.");
  };

  const stopMission = () => {
    setIsMissionActive(false);
    veriGonder({ komut: 'MANUAL_CONTROL', hiz: 0, yon: 1, aci: 90 });
    Alert.alert("Görev İptal Edildi 🛑", "Araç durduruldu ve manuel moda alındı.");
  };

  const routeCoordinates = carLocation.isValidGps 
    ? [{ latitude: carLocation.latitude, longitude: carLocation.longitude }, ...waypoints]
    : waypoints;

  return (
    <SafeAreaView style={styles.container}>
      <View style={[styles.statusHeader, { backgroundColor: baglantiDurumu.includes('Bağlandı') ? '#1b5e20' : '#b71c1c' }]}>
        <Text style={styles.statusText}>Sistem: {baglantiDurumu}</Text>
        <Text style={styles.targetText}>Eklenen Nokta: {waypoints.length} / 20</Text>
        {!carLocation.isValidGps && (
          <Text style={styles.warningText}>Uyarı: GPS Sinyali Bekleniyor (PPS Açık Hava)...</Text>
        )}
      </View>

      <MapView 
        provider={PROVIDER_GOOGLE} 
        style={styles.map} 
        initialRegion={region} 
        onPress={handleMapPress}     
        onLongPress={handleMapPress}  
        showsUserLocation={true}
      >
        {carLocation.isValidGps && (
          <Marker coordinate={{ latitude: carLocation.latitude, longitude: carLocation.longitude }} flat={true} rotation={carLocation.heading}>
            <View style={styles.carMarker}><Text style={{ fontSize: 24 }}>🚗</Text></View>
          </Marker>
        )}

        {waypoints.map((wp, index) => (
          <Marker 
            key={index} 
            coordinate={wp} 
            pinColor={index === waypoints.length - 1 ? "#f44336" : "#2196F3"} 
            title={`Hedef ${index + 1}`}
          />
        ))}

        {waypoints.length > 0 && (
          <Polyline coordinates={routeCoordinates} strokeColor="#1EB1FC" strokeWidth={3} lineDashPattern={[5, 5]} />
        )}
      </MapView>

      <View style={styles.buttonContainer}>
        {waypoints.length > 0 && (
          <>
            <TouchableOpacity 
              style={[styles.actionBtn, isMissionActive ? styles.stopBtnStyle : styles.startBtnStyle]} 
              onPress={isMissionActive ? stopMission : startMission}
            >
              <Text style={styles.actionBtnText}>
                {isMissionActive ? "🛑 GÖREVİ DURDUR" : "🚀 GÖREVİ BAŞLAT"}
              </Text>
            </TouchableOpacity>

            {!isMissionActive && (
              <TouchableOpacity style={styles.clearBtnStyle} onPress={clearRoute}>
                <Text style={styles.clearBtnText}>🗑️ ROTAYI SIFIRLA</Text>
              </TouchableOpacity>
            )}
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212' },
  map: { flex: 1 },
  statusHeader: { padding: 12, alignItems: 'center', justifyContent: 'center', zIndex: 10 },
  statusText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
  targetText: { color: '#bbb', fontSize: 13, marginTop: 4, fontStyle: 'italic' },
  warningText: { color: '#FFEB3B', fontSize: 12, marginTop: 4, fontWeight: 'bold' },
  carMarker: { backgroundColor: 'rgba(30, 177, 252, 0.2)', padding: 5, borderRadius: 20, borderWidth: 1, borderColor: '#1EB1FC' },
  buttonContainer: { position: 'absolute', bottom: 50, width: '100%', alignItems: 'center', zIndex: 999 },
  actionBtn: { paddingVertical: 15, paddingHorizontal: 40, borderRadius: 30, elevation: 5, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 5, marginBottom: 15, width: '80%', alignItems: 'center' },
  startBtnStyle: { backgroundColor: '#4CAF50' },
  stopBtnStyle: { backgroundColor: '#D32F2F' },
  actionBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 18, letterSpacing: 1 },
  clearBtnStyle: { backgroundColor: '#fff', paddingVertical: 10, paddingHorizontal: 20, borderRadius: 20, borderWidth: 1, borderColor: '#D32F2F', elevation: 3 },
  clearBtnText: { color: '#D32F2F', fontWeight: 'bold', fontSize: 14 }
});