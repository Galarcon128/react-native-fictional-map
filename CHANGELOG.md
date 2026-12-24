# Changelog

## 0.2.1 — 2026-12-24

- Android: usa Kotlin integrado en AGP 9, incluso si la aplicación conserva el plugin anterior para otros módulos.

## 0.2.0 — 2026-12-22

- Glorietas conectadas a las calles, avenidas diagonales, árboles y senderos en parques grandes.
- Autopistas horizontales continuas con la prop `highwayOrientation` y selector en el drawer de la demo.

- Prop `autoPan={{speed, direction}}`: movimiento nativo continuo en Android/iOS, generación de nuevas zonas y posición conservada al detenerlo.
- Pausa al tocar con reanudación tras un segundo; pausa al pasar a segundo plano.
- Controles de movimiento, velocidad y dirección en la demo.

## 0.1.0 — 2026-12-21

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
