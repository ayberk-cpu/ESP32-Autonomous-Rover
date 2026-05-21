#include <Arduino.h>
#include <Wire.h>
#include <Adafruit_Sensor.h>
#include <Adafruit_BNO055.h>
#include <utility/imumaths.h>
#include <ESP32Servo.h>
#include <ESP32PWM.h> 
#include <TinyGPS++.h>
#include <WiFi.h>
#include <WebSocketsServer.h>
#include <ArduinoJson.h>

#define SERVO_PIN 13
#define MOTOR_ILERI_PIN 27 
#define MOTOR_GERI_PIN 26  
#define GPS_RX_PIN 16
#define GPS_TX_PIN 17
#define TRIG_PIN 5
#define ECHO_PIN 18

const int freq = 500;         
const int resolution = 8;      
const int ileriKanal = 4; 
const int geriKanal = 5;

const char* ssid = "---";       
const char* password = "---"; 

Adafruit_BNO055 bno = Adafruit_BNO055(55, 0x28); 
Servo direksiyon;
TinyGPSPlus gps;
HardwareSerial gpsSerial(2); 
WebSocketsServer webSocket = WebSocketsServer(81);

enum SurusModu { OTONOM, MANUEL };
SurusModu guncelMod = MANUEL;

struct RotaNoktasi {
  double lat;
  double lng;
};
RotaNoktasi dinamikRota[20];
int toplamNokta = 0;
int aktifHedefIndeks = 0;

float otonomHedefAci = 90.0;
float hedefeKalanMesafe = 999.0;
float mevcutYon = 0.0;
float yonOfseti = 0.0; 

enum ManevraDurumu { ROTA_TEMIZ, GERI_SAG_YAP, ILERI_SOL_YAP };
ManevraDurumu manevra = ROTA_TEMIZ;
unsigned long manevraZamanlayici = 0;
const int manevraSuresi = 1000; 

float Kp = 1.5; 
int otonomHizYuzde = 30; 
bool gorevBasladi = false;
int manuelHizYuzde = 0;
int manuelYon = 1; 
int sonServoAcisi = 90;

unsigned long sonDonguZamani = 0;

void arabayiDurdur() {
  ledcWrite(ileriKanal, 0);
  ledcWrite(geriKanal, 0);
}

void motorSur(int yuzde, int yon) {
  int pwmDegeri = map(yuzde, 0, 100, 0, 255);
  if (yon == 1) { 
    ledcWrite(geriKanal, 0);
    ledcWrite(ileriKanal, pwmDegeri);
  } else if (yon == -1) { 
    ledcWrite(ileriKanal, 0);
    ledcWrite(geriKanal, pwmDegeri);
  }
}

long ultrasonikMesafeOku() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  
  long sure = pulseIn(ECHO_PIN, HIGH, 20000); 
  if (sure == 0) return 999; 
  return sure * 0.034 / 2; 
}

void webSocketEvent(uint8_t num, WStype_t type, uint8_t * payload, size_t length) {
  if (type == WStype_TEXT) {
    StaticJsonDocument<256> doc;
    DeserializationError error = deserializeJson(doc, payload);

    if (!error) {
      String komut = doc["komut"];

      if (komut == "CALIBRATE_MPU") {
        guncelMod = MANUEL;
        gorevBasladi = false;
        arabayiDurdur();
        direksiyon.write(90);
        
        sensors_event_t event;
        bno.getEvent(&event);
        yonOfseti = event.orientation.x;
      }
      else if (komut == "ADD_WAYPOINT") {
        if (toplamNokta < 20) {
          dinamikRota[toplamNokta].lat = doc["lat"];
          dinamikRota[toplamNokta].lng = doc["lng"];
          toplamNokta++;
        }
      }
      else if (komut == "CLEAR_ROUTE") {
        toplamNokta = 0;
        aktifHedefIndeks = 0;
        manevra = ROTA_TEMIZ;
        guncelMod = MANUEL;
        gorevBasladi = false;
        arabayiDurdur();
      }
      else if (komut == "START_MISSION") {
        if (toplamNokta > 0) {
          aktifHedefIndeks = 0;
          gorevBasladi = true;
          guncelMod = OTONOM;
        }
      }
      else if (komut == "SET_OTONOM_SPEED") {
        otonomHizYuzde = doc["hiz"]; 
      }
      else if (komut == "SET_PID") {
        Kp = doc["kp"];
      }
      else if (komut == "MANUAL_CONTROL") {
        guncelMod = MANUEL;
        gorevBasladi = false; 
        
        manuelHizYuzde = doc["hiz"];
        manuelYon = doc["yon"];
        int yeniAci = doc["aci"];

        if (manuelHizYuzde == 0) {
          arabayiDurdur();
        } else {
          motorSur(manuelHizYuzde, manuelYon);
        }

        if (yeniAci != sonServoAcisi) {
          direksiyon.write(yeniAci); 
          sonServoAcisi = yeniAci;
        }
      }
    }
  }
}

void setup() {
  Serial.begin(115200);
  gpsSerial.begin(9600, SERIAL_8N1, GPS_RX_PIN, GPS_TX_PIN);
  Wire.begin(21, 22);

  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);

  delay(2000); 

  if (!bno.begin()) {
    while (1) { delay(10); } 
  }
  bno.setExtCrystalUse(true);

  ESP32PWM::allocateTimer(0);
  ESP32PWM::allocateTimer(1);
  ESP32PWM::allocateTimer(2);
  ESP32PWM::allocateTimer(3);

  direksiyon.setPeriodHertz(50);
  direksiyon.attach(SERVO_PIN, 500, 2400);
  direksiyon.write(90); 

  ledcSetup(ileriKanal, freq, resolution);
  ledcSetup(geriKanal, freq, resolution);
  ledcAttachPin(MOTOR_ILERI_PIN, ileriKanal);
  ledcAttachPin(MOTOR_GERI_PIN, geriKanal);
  arabayiDurdur(); 

  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
  }

  webSocket.begin();
  webSocket.onEvent(webSocketEvent);
}

void loop() {
  webSocket.loop();

  while (gpsSerial.available() > 0) {
    gps.encode(gpsSerial.read());
  }

  unsigned long suan = millis();
  
  if (suan - sonDonguZamani >= 50) { 
    sonDonguZamani = suan;

    sensors_event_t event;
    bno.getEvent(&event);
    
    float hamYon = event.orientation.x;
    mevcutYon = hamYon - yonOfseti;
    if (mevcutYon < 0) mevcutYon += 360.0;
    if (mevcutYon >= 360.0) mevcutYon -= 360.0;

    if (guncelMod == OTONOM && gps.location.isValid() && gorevBasladi && toplamNokta > 0) {
      
      long onMesafe = ultrasonikMesafeOku();

      if (manevra == ROTA_TEMIZ) {
        if (onMesafe < 30) { 
          manevra = GERI_SAG_YAP;
          manevraZamanlayici = suan;
        } 
        else {
          double suankiLat = gps.location.lat();
          double suankiLng = gps.location.lng();
          
          double anlikHedefLat = dinamikRota[aktifHedefIndeks].lat;
          double anlikHedefLng = dinamikRota[aktifHedefIndeks].lng;

          hedefeKalanMesafe = gps.distanceBetween(suankiLat, suankiLng, anlikHedefLat, anlikHedefLng);

          if (hedefeKalanMesafe <= 2.5) { 
            aktifHedefIndeks++; 
            
            if (aktifHedefIndeks >= toplamNokta) { 
              guncelMod = MANUEL; 
              gorevBasladi = false; 
              direksiyon.write(90); 
              arabayiDurdur();
            }
          } else {
            otonomHedefAci = gps.courseTo(suankiLat, suankiLng, anlikHedefLat, anlikHedefLng);
            
            float hata = otonomHedefAci - mevcutYon;
            if (hata > 180.0) hata -= 360.0;
            if (hata < -180.0) hata += 360.0;
            if (abs(hata) <= 3.0) hata = 0.0;

            float YON_CARPANI = 1.0; 
            int servoAcisi = 90 + (int)(hata * YON_CARPANI * Kp * 0.5); 
            servoAcisi = constrain(servoAcisi, 45, 135); 
            direksiyon.write(servoAcisi);
            
            motorSur(otonomHizYuzde, 1); 
          }
        }
      }
      
      else if (manevra == GERI_SAG_YAP) {
        direksiyon.write(135); 
        int manevraHizi = otonomHizYuzde > 40 ? otonomHizYuzde : 40; 
        motorSur(manevraHizi, -1); 

        if (suan - manevraZamanlayici > manevraSuresi) {
          manevra = ILERI_SOL_YAP;
          manevraZamanlayici = suan;
        }
      }

      else if (manevra == ILERI_SOL_YAP) {
        direksiyon.write(45); 
        int manevraHizi = otonomHizYuzde > 40 ? otonomHizYuzde : 40;
        motorSur(manevraHizi, 1); 

        if (suan - manevraZamanlayici > manevraSuresi) {
          if (onMesafe > 30) { 
            manevra = ROTA_TEMIZ; 
          } else {
            manevra = GERI_SAG_YAP; 
            manevraZamanlayici = suan;
          }
        }
      }
    }

    static unsigned long sonTelemetri = 0;
    if (suan - sonTelemetri > 500) { 
      uint8_t sys, gyro, accel, mag = 0;
      bno.getCalibration(&sys, &gyro, &accel, &mag);

      double latVerisi = gps.location.isValid() ? gps.location.lat() : 0.0;
      double lngVerisi = gps.location.isValid() ? gps.location.lng() : 0.0;
      double hizVerisi = gps.speed.isValid() ? gps.speed.kmph() : 0.0;

      char telemetriPaketi[80];
      snprintf(telemetriPaketi, sizeof(telemetriPaketi), "%.6f,%.6f,%.1f,%d,%.1f,%d", 
               latVerisi, lngVerisi, mevcutYon, gps.satellites.value(), hizVerisi, gyro);
      webSocket.broadcastTXT(telemetriPaketi);
      sonTelemetri = suan;
    }
  }
}