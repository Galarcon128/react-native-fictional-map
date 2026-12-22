# Estado de validación — 21 de diciembre de 2026

Base: React Native 0.89.1, React 19.3.0, Node 24.13.1, TypeScript 5.9.3. Se han añadido implementaciones nativas para Android e iOS; esto todavía no certifica una versión de producción.

## Comprobado en este entorno

- TypeScript de la librería y de la app de ejemplo, sin errores.
- Quince pruebas sobre el generador compilado: determinismo y normalización de semillas, validación de entradas, ciudades conectadas en tres densidades y límites de geometría.
- 300 ciudades (semillas 0–99, densidades low/medium/high): rutas con aristas existentes, puentes horizontales, red conectada, edificios y parques con dimensiones positivas fuera del agua. Estas comprobaciones no constituyen una prueba formal para todas las semillas.
- Codegen Android e iOS con React Native 0.89.1, incluyendo el registro de `RNFictionalMapView` en el proveedor iOS.
- Compilación aislada de `compileDebugKotlin` y `compileDebugJavaWithJavac` de la librería: **BUILD SUCCESSFUL**, con JDK 17, Android SDK 36, Kotlin 2.3.21 y React Android 0.89.1. Se usó un proyecto Gradle temporal sin la app para evitar el NDK incompleto. Esto comprueba Kotlin y las interfaces Java generadas; no comprueba el APK, JNI/C++ o renderizado en dispositivo.
- Instalación del tarball en un proyecto npm independiente, fuera del monorepo, con verificación de entradas JS/tipos, fuentes nativas y Codegen Android/iOS, incluido el registro iOS.
- Autolinking de la demo: reconoce el paquete Kotlin y el podspec iOS.
- Metro: bundles de producción JavaScript para Android e iOS, generados sin errores. Un bundle no verifica la compilación o ejecución del código nativo.
- `npm pack`: tarball generado e inspeccionado. Contiene TypeScript, JavaScript compilado, tipos, código nativo, podspec y documentación; excluye la demo, node_modules, pruebas y builds nativos.
- Vista de diagnóstico de las tres paletas generada con la geometría real. No es una captura Android/iOS y no verifica su rasterización nativa.
- El chequeo de publicación rechaza los metadatos provisionales, como se espera.

## Android verificado en dispositivo físico

- `:app:assembleRelease`: **BUILD SUCCESSFUL**, ARM64, React Native 0.89.1, JDK 17, SDK/Build Tools 36 y NDK 28.2.13676358.
- APK instalado mediante ADB y app abierta en un Samsung SM_F766B con Android API 37.
- Componente visible en pantalla: calles, edificios, parques, río, puentes, ruta y overlays. Captura real guardada localmente en `preview/device-demo.png` (fuera del paquete npm).
- Se vio la ciudad con semilla 48 en la app. No se necesita Metro: el APK Release incluye el bundle Hermes.
- La primera compilación con NDK 27 produjo un fallo de carga C++ (`__cxa_init_primary_exception`). Se recompiló con el NDK 28 oficial completo, descargado y verificado en un SDK temporal en `/tmp`, sin reemplazar la instalación global incompleta. No se debe sustituir el NDK 28 por el 27 para esta versión de React Native.
- Se corrigió la ruta del compilador Hermes de la demo para npm workspaces.
- Esta comprobación visual de Android no equivale a pruebas en modo avión, de todos los controles o de todas las semillas.

## Paisajes y parques grandes

- Nuevas props públicas `feature` (`river`, `highway`, `none`) y `parkSize` (`small`, `large`, `mixed`). El esquema interno de escena ahora tiene versión 2.
- `npm run verify`: tipos de librería y demo y 15 pruebas correctas. Además de los 300 casos originales, se cubren 810 casos de las nueve combinaciones de paisaje/parques en tres densidades y 30 semillas, comprobando determinismo, conectividad, rutas, separación de edificios/parques/corredores y ausencia de calles dentro de parques.
- Cada modo con parques grandes generó al menos dos parques de más de 140 unidades por lado en esos casos. Las calles interiores se eliminan antes de construir el grafo de rutas.
- `:app:assembleRelease` actualizado: BUILD SUCCESSFUL. Demo reinstalada y abierta en el Samsung.
- Revisión visual real de río con parques mixtos, ciudad sin corredor con parques grandes y autopista con parques grandes. Capturas en `preview/device-parks-{river,none,highway}.png`; controles en `preview/device-landscape-controls.png`.
- Renderizador Android actualizado y verificado en dispositivo. Renderizador iOS actualizado con la misma geometría, pero su compilación y revisión visual siguen pendientes de Xcode.

## Demo a pantalla completa y drawer izquierdo

- La demo utiliza una sola instancia del mapa ocupando toda la vista. Se eliminaron la presentación, badges, tarjetas y textos sobre el mapa.
- Todas las opciones se trasladaron a un panel izquierdo de ancho adaptable con `Modal` y `Animated` de React Native. Incluye semilla, regeneración, paisaje, zonas verdes, paleta, densidad y switches de capas.
- El panel admite cierre con X, fondo y Atrás de Android; incorpora etiquetas de accesibilidad y respeta la preferencia de reducir movimiento. La accesibilidad con lector de pantalla sigue pendiente de revisión en dispositivo.
- Android utiliza modo inmersivo con barras transitorias mediante deslizamiento desde los bordes.
- Comprobación TypeScript de la demo correcta; `:app:assembleRelease` con BUILD SUCCESSFUL e instalación en Samsung SM_F766B.
- Verificados en dispositivo: mapa sin textos/barras, apertura del drawer, cambio a Noche, cierre con Atrás manteniendo la selección, reapertura, regreso a Día y cierre con X. Sin errores AndroidRuntime/ReactNativeJS en el proceso comprobado.
- Capturas: `preview/device-fullscreen.png`, `preview/device-drawer.png`, `preview/device-fullscreen-night.png`.
- No hay nuevas dependencias de navegación. Esta actualización de UI de la demo no modifica la API ni el generador de la librería. iOS sigue pendiente de validación con Xcode.

## Navegación XY y mundo procedural por zonas

- Nueva prop `interactive` (predeterminada `false` para conservar el uso decorativo). La demo la activa.
- Gestos nativos: `MotionEvent` en Android y `UIPanGestureRecognizer` en iOS. Cámara y trazados se actualizan sin estado React por fotograma. Un evento Fabric `onViewportRequest` solicita las zonas cuando cambia el índice de la cámara.
- Paquetes de ventana con nueve zonas; cachés LRU independientes JavaScript/nativa con máximo de 25 zonas por instancia. La geometría expulsada se regenera a partir de semilla/coordenadas. El límite de coordenadas protege la precisión y las solicitudes de prefetch.
- Nuevos ejes globales de calles y corredor continuo en Y. Las zonas de otras columnas no duplican el río o la autopista. La ruta ilustrativa sólo existe en la zona inicial.
- `npm run verify`: 19 pruebas correctas, incluidos los casos anteriores y cuatro pruebas nuevas de continuidad, caché, tamaño de paquetes y validación de coordenadas.
- La prueba de continuidad se amplió a seis semillas, tres densidades, tres paisajes, tres modos de parques y cuatro ubicaciones positivas/negativas; compara calles, jerarquía y extremos del corredor con los vecinos este y sur.
- Se recorrieron 60 ventanas en la prueba de caché sin superar 25 entradas y se verificó igualdad de geometría tras expulsión/regeneración. Se verificaron paquetes de densidad alta bajo el límite de parseo nativo.
- Codegen Android/iOS correcto, incluyendo `interactive` y la estructura del evento Fabric. `:app:assembleRelease`: BUILD SUCCESSFUL, con Kotlin y JNI/C++ actualizados. Demo reinstalada y ejecutada en el Samsung.
- Verificación física de recorridos largos: 12 arrastres horizontales y ocho verticales, más retorno; las capturas después de ocho y doce arrastres siguen mostrando contenido diferente (no se quedó limitada a la ventana inicial). La comparación visual al regresar tuvo diferencia media de 0,0474/255 por canal, compatible con pequeñas variaciones de rasterización y cámara.
- Revisión visual adicional de nuevas zonas al norte/oeste y apertura del drawer tras navegar. Sin errores AndroidRuntime/ReactNativeJS en el proceso comprobado.
- Capturas locales: `preview/device-world-{before,east-8,east-12,xy,return,negative,final,drawer}.png`.
- Los gestos, caché y renderizador iOS se implementaron, pero no se compilaron ni ejecutaron en Xcode en este entorno. Queda pendiente medir tirones al generar nuevas zonas en dispositivos de gama baja y revisar gestos anidados/accesibilidad.

## Preparación pública de 0.1.0

- Repositorio público creado y código subido: https://github.com/Galarcon128/react-native-fictional-map
- Autor: Gabriel Alarcon, enlazado al perfil público de GitHub sin publicar correos personales. Licencia MIT confirmada. Metadatos npm y podspec completos; el podspec espera el tag `v0.1.0`.
- `npm run verify`: 19 pruebas correctas. `npm publish --dry-run --access public` correcto, sin publicar en el registro. Paquete inspeccionado; incluye fuentes, tipos, nativos y changelog y excluye demo, dependencias y builds.
- Primer workflow remoto: JavaScript y Xcode/iOS completados correctamente. Run: https://github.com/Galarcon128/react-native-fictional-map/actions/runs/50912900239
- Xcode compiló el workspace `FictionalMapExample` para simulador con Codegen/Pods. Esto reemplaza el estado anterior de compilación iOS no verificada, pero no constituye una prueba visual o de interacción en iOS.
- La preparación inicial de Android CI falló al intentar instalar el paquete obsoleto `tools`; la configuración se corrigió para instalar `platform-tools` y el SDK/NDK probados.
- npm no tiene una sesión iniciada en esta máquina. La versión 0.1.0 todavía no se ha publicado.

## CI de la revisión preparada para 0.1.0

- Run final correcto: https://github.com/Galarcon128/react-native-fictional-map/actions/runs/50958842310
- Código verificado en el commit `40bd21306fab2d397bd753d31829cf8b1cedc4b4`: jobs JavaScript, Android Release x86_64 e iOS/Xcode completados correctamente.
- Esta actualización posterior sólo registra documentación; no cambia código, dependencias ni configuración de compilación.
- Tag de la revisión preparada: `v0.1.0`. Paquete npm todavía pendiente de autenticación y publicación.
- La compilación iOS está verificada en CI. Las pruebas visuales y de interacción iOS en dispositivo continúan pendientes, como se indica en README y changelog.

## Publicación npm 0.1.0

- Publicación interactiva autorizada por la cuenta npm `galarcon`, con confirmación adicional en Chrome.
- `npm publish --access public` completado: `+ react-native-fictional-map@0.1.0`.
- Disponibilidad verificada mediante el registro público: https://www.npmjs.com/package/react-native-fictional-map/v/0.1.0
- Tarball: https://registry.npmjs.org/react-native-fictional-map/-/react-native-fictional-map-0.1.0.tgz
- Versión, licencia MIT, repositorio y distribución comprobados con `npm view` tras el procesamiento del registro.
- Fuente publicada identificada por el tag `v0.1.0`. Los estados anteriores de autenticación/publicación pendientes describen la preparación histórica.
- Las comprobaciones pendientes de dispositivo iOS y rendimiento se mantienen; la publicación no las convierte en verificadas.

## Pendiente

- Ejecución y revisión interactiva iOS en dispositivo/simulador. La compilación ya se validó con Xcode a través de GitHub Actions; el entorno local sigue siendo Linux.
- Reciclado de vistas, revisión exhaustiva de tipografía, clipping y accesibilidad en dispositivos. La compilación C++/JNI y el renderizado real de Fabric ya se comprobaron en Android.
- Compilación y ejecución del tarball dentro de una app nativa independiente en ambas plataformas (la instalación npm y Codegen ya se comprobaron).
- Mediciones de incremento APK/IPA, memoria y tiempo de generación/dibujo en dispositivos de gama baja.
- Modo avión en builds Release y revisión visual nativa de semillas variadas.

## 0.1.1 — autoPan en preparación

- `npm run verify`: TypeScript de biblioteca/demo y 21 pruebas aprobadas, incluidas velocidad, dirección, diagonales y entradas inválidas de autoPan.
- Movimiento con Choreographer en Android y CADisplayLink en iOS; limpieza al desmontar/reciclar y pausa por ciclo de vida nativo.
- La prop es optativa y no cambia el comportamiento estático predeterminado. Una vez activado el streaming se conserva hasta desmontar para evitar reiniciar la cámara al retirar autoPan.
- Android Release arm64-v8a compilado con SDK 36, NDK 28.2 y JDK 17; demo instalada en Samsung SM-F766B.
- Prueba física con autoPan a 64 puntos/s: avance continuo y zonas nuevas; dos capturas separadas 1,2 segundos durante pulsación idénticas; capturas diferentes después de soltar y reanudar. Sin errores AndroidRuntime/ReactNativeJS en esa sesión.
- Prueba de segundo plano: al regresar la cámara continúa sin acumular los tres segundos de pausa.
- Codegen iOS ejecutado correctamente; `autoPanSpeed`, `autoPanX` y `autoPanY` generados como doubles con valor inicial cero.
- `npm pack --dry-run`: 56 archivos y aproximadamente 43,8 kB; no añade dependencias de ejecución.
- CI de la rama: https://github.com/Galarcon128/react-native-fictional-map/actions/runs/51116885943. JavaScript aprobado; Android/iOS todavía en ejecución/cola al registrar esta comprobación.
- Publicación npm 0.1.1 pendiente. La verificación anterior de iOS para 0.1.0 no acredita la compilación del código nuevo.

## 0.2.0

- 22 pruebas aprobadas, incluida la continuidad de la autopista horizontal entre zonas.
- Android Release arm64-v8a compilado y probado en un Samsung SM-F766B. Se verificaron la ruta sobre una glorieta, la autopista horizontal y el desplazamiento con autoPan.
- La interacción en un dispositivo iOS sigue pendiente. Consulta [GitHub Actions](https://github.com/Galarcon128/react-native-fictional-map/actions/runs/51119132269) para el estado de la compilación.
