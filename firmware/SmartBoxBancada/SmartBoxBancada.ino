// SmartBox: bancada ESP32 DevKitC V4. Somente LEDs e contato seco, alimentados por USB.
#include <Arduino.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <esp_arduino_version.h>
#include <time.h>
#if ESP_ARDUINO_VERSION_MAJOR < 4
#include <WiFiClientSecure.h>
#endif
#if __has_include("config.local.h")
#include "config.local.h"
#else
#error "Copie config.example.h para config.local.h e preencha os dados localmente."
#endif

constexpr int PIN_RED=25, PIN_GREEN=26, PIN_SENSOR=27;
constexpr uint32_t PERIOD_MS=15000;
bool frontOpen=true, candidate=true;
uint32_t changedAt=0, sentAt=0;

void reportBench(){
 if(WiFi.status()!=WL_CONNECTED || time(nullptr)<1700000000){Serial.println("Aguardando Wi-Fi e relógio.");return;}
 int rssi=constrain((int)WiFi.RSSI(),-120,0);
 HTTPClient http;
 http.setConnectTimeout(5000);
 http.setTimeout(5000);
#if ESP_ARDUINO_VERSION_MAJOR >= 4
 http.useBuiltinCACertBundle();
 if(!http.begin(String(SUPABASE_URL)+"/rest/v1/rpc/smartbox_bench_heartbeat"))return;
#else
 // Core 3.x necessita uma CA confiável PEM em config.local.h.
 if(!ROOT_CA_PEM[0]){Serial.println("Configure o certificado CA primeiro.");return;}
 WiFiClientSecure tls;
 tls.setCACert(ROOT_CA_PEM);
 if(!http.begin(tls,String(SUPABASE_URL)+"/rest/v1/rpc/smartbox_bench_heartbeat"))return;
#endif
 http.addHeader("apikey",SUPABASE_PUBLISHABLE_KEY);
 http.addHeader("Content-Type","application/json");
 char payload[256];
 snprintf(payload,sizeof(payload),"{\"p_token\":\"%s\",\"p_front_open\":%s,\"p_led_red\":%s,\"p_led_green\":%s,\"p_rssi\":%d}",DEVICE_TOKEN,frontOpen?"true":"false",frontOpen?"false":"true",frontOpen?"true":"false",rssi);
 int status=http.POST(String(payload));
 String response=status==200?http.getString():String("");
 response.trim();
 Serial.println(status==200&&response=="true"?"Telemetria aceita.":"Telemetria não confirmada.");
 http.end();
}
void setup(){
 Serial.begin(115200);
 pinMode(PIN_RED,OUTPUT);pinMode(PIN_GREEN,OUTPUT);pinMode(PIN_SENSOR,INPUT_PULLUP);
 frontOpen=candidate=digitalRead(PIN_SENSOR)==HIGH;
 digitalWrite(PIN_RED,!frontOpen);digitalWrite(PIN_GREEN,frontOpen);
 WiFi.mode(WIFI_STA);WiFi.setAutoReconnect(true);WiFi.begin(WIFI_NAME,WIFI_PASSWORD);
 configTime(0,0,"pool.ntp.org","time.google.com");
 sentAt=millis()-PERIOD_MS;
}
void loop(){
 const uint32_t now=millis();
 // Contato passivo fechado para GND = tampa fechada; conferir o tipo do sensor.
 bool reading=digitalRead(PIN_SENSOR)==HIGH;
 if(reading!=candidate){candidate=reading;changedAt=now;}
 if(candidate!=frontOpen && (uint32_t)(now-changedAt)>=50){
  frontOpen=candidate;
  digitalWrite(PIN_RED,!frontOpen);digitalWrite(PIN_GREEN,frontOpen);
 }
 if((uint32_t)(now-sentAt)>=PERIOD_MS){sentAt=now;reportBench();}
 delay(10);
}
