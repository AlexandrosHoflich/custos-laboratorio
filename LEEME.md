# Laboratorio IA · Custos Nominum · versión web (v0.2-web, 2026 12 07)

Copia del laboratorio para medir en el **iPad** y el **S25** por `https://`. Solo datos FICTICIOS; no es la app.

- Código: `js/lab.js` (igual al del Lenovo, salvo la descarga con huella) y `js/nucleo/` (detect, nombres, barrido de v0.17.3).
- Librería: `lib/v3` = Transformers.js 3.8.1 + ONNX Runtime 1.22 (huellas iguales a `huellas.txt`).
- Modelos: **no van aquí**. La página los baja de Hugging Face la primera vez, comprueba la SHA-256 contra `huellas.json` y solo entonces los guarda en la caché del navegador. Si la huella no coincide, se detiene.
- En GitHub Pages no hay COOP/COEP: corre con un solo hilo.

## Uso en iPad o S25
1. Abrir la dirección publicada en Safari (iPad) o Chrome (S25), con wifi.
2. Formato «q4f16», motor «WebGPU» (si falla, «WASM»). Para empezar: solo A y E 0,5B.
3. «Medir»; al terminar, «Guardar resultados» y pasar el JSON a `03 Mediciones`.
4. «Borrar modelos descargados» libera el espacio cuando ya no se necesiten.
