# Changelog

## 0.1.0 — en preparación

Primera versión pública de `react-native-fictional-map`, bajo licencia MIT.

- Mapas ficticios offline, reproducibles por semilla, sin SDK de mapas ni permisos de ubicación.
- Renderizadores Android Canvas/Kotlin e iOS Core Graphics/Objective-C++, conectados con Fabric y Codegen.
- Tres densidades y tres paletas: día, noche y arena.
- Paisaje configurable: río, autopista o ninguno; parques pequeños, grandes o mixtos.
- Ruta ilustrativa, nombres opcionales y soporte de overlays mediante `children`.
- Arrastre XY nativo con `interactive`, generación de zonas vecinas y cachés LRU de hasta 25 zonas por instancia.
- Continuidad de calles y corredores entre zonas y regeneración determinista al regresar.
- Demo React Native con mapa a pantalla completa y drawer izquierdo.

Compatibilidad inicial: React Native 0.89.1, React 19.3 y nueva arquitectura. Android se verificó en un Samsung físico; iOS compila con Xcode en GitHub Actions y quedan pendientes las pruebas de interacción en dispositivo. No incluye coordenadas geográficas, GPS ni navegación real.
