# Fictional Map Example

App nativa de prueba de `react-native-fictional-map`, conectada al paquete de la raíz con npm workspaces. Android e iOS usan las carpetas generadas por la plantilla oficial de React Native 0.89.1; la lógica de la demo está en `App.tsx`.

Desde la raíz del repositorio:

```bash
npm ci
npm run example:start
# En otra terminal:
npm run example:android
# O, en macOS tras instalar Pods:
npm run example:ios
```

Consulta `../README.md` para requisitos de SDK, Pods y funcionamiento offline.

La interfaz usa un único mapa a pantalla completa y un drawer izquierdo animado para todas las opciones. El drawer utiliza `Modal` y `Animated` de React Native, sin dependencias de navegación adicionales.

El mapa tiene `interactive` activado: arrastra con un dedo en X/Y para explorar. Las zonas vecinas se generan localmente, y la cámara conserva su posición al abrir el drawer o cambiar la paleta.
