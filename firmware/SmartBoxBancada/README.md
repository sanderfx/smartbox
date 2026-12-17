# SmartBox — ESP32 de bancada

Esta versão envia telemetria real, não comanda entregas, fechadura, relé, bateria ou alimentação de potência. Use somente a bancada alimentada por USB, com LEDs de baixo consumo e sensor passivo, conforme o diagrama anteriormente definido. A integração física definitiva é uma etapa separada para técnico responsável.

## Configuração
1. Use ESP32 DevKitC V4 / ESP32-WROOM e Arduino IDE com pacote Arduino-ESP32. O código usa HTTPS validado. Core 4.x usa a lista CA inclusa; no core 3.x é necessário fornecer uma CA PEM confiável e atual para o servidor. Não desative a verificação TLS.
2. Abra SmartBoxBancada.ino, copie config.example.h para config.local.h e preencha localmente os dados da rede Wi-Fi e a chave publicável do Supabase (não use service_role ou chave secreta).
3. No painel SmartBox, na seção Monitoramento da placa, gere uma credencial e copie para DEVICE_TOKEN. Uma nova credencial invalida a antiga.
4. Compile para o modelo da placa e teste primeiro via USB. O monitor serial usa 115200. O painel consulta leituras a cada 15 segundos e marca ausência de comunicação após 90 segundos.
5. Os indicadores LED correspondem ao comando digital emitido pelo programa, não a uma medição de corrente ou de travamento.

A senha Wi-Fi, a credencial e o arquivo config.local.h jamais devem ser enviados ao GitHub. O endpoint recebe somente telemetria, sem dados de moradores ou entregadores. O programa ainda precisa de validação de compilação e teste na placa real.
