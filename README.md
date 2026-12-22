# react-native-fictional-map

Mapas ficticios y decorativos para React Native, generados por semilla y dibujados con APIs nativas. Funcionan offline: sin descargar teselas, SDK de mapas, claves ni permisos de ubicación.

**Publicada: 0.1.0. Versión en preparación: 0.2.0.** Requiere React Native **0.89.1 / nueva arquitectura** y React **19.3**. Android está probado en dispositivo físico; iOS compila en GitHub Actions con Xcode, con pruebas de interacción en dispositivo todavía pendientes. Consulta [VALIDATION.md](./VALIDATION.md) para el estado de las comprobaciones. Disponible en [npm](https://www.npmjs.com/package/react-native-fictional-map).

## Instalación

Instala la versión 0.1.0:

```bash
npm install react-native-fictional-map@0.1.0
```

Para ejecutar la demo o contribuir, clona [el repositorio](https://github.com/Galarcon128/react-native-fictional-map) y utiliza la app `example/`, enlazada al paquete local mediante npm workspaces.

En iOS hay que instalar Pods y recompilar. El componente requiere una compilación nativa; Expo Go no incluye su código. Con Expo requiere un development build y validar la versión de React Native compatible. Web y la arquitectura antigua no están soportados.

```tsx
import {FictionalMap} from 'react-native-fictional-map';

export function DestinationCard() {
  return (
    <FictionalMap
      interactive
      seed={42}
      theme="light"
      density="medium"
      feature="highway"
      parkSize="mixed"
      showRoute
      style={{height: 280, borderRadius: 24}}
    />
  );
}
```

**Define alto y ancho** mediante `style` o el layout del padre. En modo estático se usa un mundo cuadrado normalizado de 1024 unidades, centrado y recortado para cubrir la vista. Con `interactive` o `autoPan`, esa región inicial se amplía mediante zonas procedurales contiguas de 1024 unidades. Cambiar el tamaño no genera otra ciudad; en proporciones muy anchas o altas pueden quedar fuera del recorte el río, las etiquetas o los extremos de la ruta.

| Prop | Tipo | Predeterminado | Comportamiento |
| --- | --- | --- | --- |
| `seed` | `number` | `42` | Se trunca a entero sin signo de 32 bits. Debe ser finito. |
| `theme` | `'light' \| 'dark' \| 'sand'` | `'light'` | Cambia colores sin regenerar la geometría. |
| `density` | `'low' \| 'medium' \| 'high'` | `'medium'` | Ajusta el número de calles y manzanas. |
| `feature` | `'river' \| 'highway' \| 'none'` | `'river'` | Río, autopista con pasos elevados o ciudad sin corredor central. |
| `highwayOrientation` | `vertical` o `horizontal` | `vertical` | Orientación cuando `feature="highway"`. |
| `parkSize` | `'small' \| 'large' \| 'mixed'` | `'small'` | Parques de una manzana, dos grandes parques de varias manzanas, o ambos. |
| `autoPan` | `{speed: number, direction: {x: number, y: number}}` | Sin movimiento | Disponible desde 0.1.1: movimiento nativo continuo con generación de zonas. |
| `interactive` | `boolean` | `false` | Arrastre XY nativo y generación de zonas vecinas al desplazarse. |
| `showLabels` | `boolean` | `true` | Muestra nombres ficticios de parques. |
| `showRoute` | `boolean` | `false` | Muestra una ruta ilustrativa que sigue calles y puentes. |
| `style` | `ViewStyle` | — | Dimensiones, bordes, opacidad, etc. |
| `children` | `ReactNode` | — | Overlays de React Native encima del mapa. |

### Movimiento automático (0.1.1, en preparación)

```tsx
<FictionalMap
  style={{flex: 1}}
  interactive
  autoPan={{speed: 24, direction: {x: 1, y: 0}}}
/>
```

`speed` se expresa en puntos de pantalla por segundo (dp en Android, puntos en iOS). La dirección se normaliza: `x` positivo avanza la cámara a la derecha y `y` positivo hacia abajo; el paisaje se desplaza en sentido contrario. Las diagonales conservan la misma velocidad total. Velocidad cero/negativa, valores no finitos o un vector cero detienen el movimiento.

Funciona con `interactive={false}` para fondos decorativos. Con `interactive`, tocar pausa el movimiento, permite arrastrar y reanuda un segundo después de soltar. Cambiar velocidad/dirección o retirar `autoPan` conserva la posición; cambiar semilla, densidad o paisaje reinicia la cámara. Una vez activado el mundo continuo, permanece disponible hasta desmontar el componente. No se incluye `cameraOffset`.

La animación se ejecuta en nativo mediante Choreographer/CADisplayLink, se pausa en segundo plano y se libera al desmontar. No acumula desplazamiento durante pausas ni espera de fotogramas largos; si JavaScript tarda en generar nuevas zonas, la cámara espera dentro de la geometría disponible. Los cambios de zona solicitan generación a JavaScript, sin actualizaciones React por fotograma. Para respetar “reducir movimiento”, la app puede pasar `speed: 0`; la demo lo hace automáticamente.

Acepta las demás props de `View`. Con `interactive={false}` el dibujo no captura toques; puedes usar `Pressable` como padre. Con `interactive` el mapa captura el arrastre y puede competir con un ScrollView padre. Los controles en `children` permanecen por encima del mapa y reciben sus propios toques. Por defecto el mapa se excluye de accesibilidad; usa `accessible` y una `accessibilityLabel` apropiada si aporta información a la interfaz.

La misma semilla, densidad, `feature`, `parkSize`, modo estático/interactivo y coordenadas de zona producen la misma geometría en ambas plataformas para esta versión del generador. La rasterización y las fuentes pueden diferir entre iOS y Android. Una revisión futura del algoritmo podría cambiar la ciudad; guarda también la versión del paquete si necesitas reproducir una imagen a largo plazo.

## Ejecutar la demo

Requisitos: Node 22.13+ o 24.3+ según el rango de React Native, npm con workspaces, y el entorno nativo correspondiente. La plantilla usa JDK 17+, Android SDK 37, Build Tools 37.0.0 y NDK 28.2.13676358. Para iOS necesitas macOS, Xcode compatible con RN 0.89.1, Ruby/Bundler y CocoaPods; el mínimo iOS se toma de React Native (15.1 en esta versión).

```bash
# En la raíz del repositorio
npm ci
npm run verify

# En una terminal
npm run example:start

# En otra, con un emulador o dispositivo conectado
npm run example:android
```

La demo Android también se compiló y ejecutó con **SDK/Build Tools 36 y NDK 28.2.13676358**. Si tienes ese SDK instalado, puedes generar un APK ARM64 con el bundle incluido:

```bash
cd example/android
./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a \
  -PfictionalMapBuildToolsVersion=36.0.0 \
  -PfictionalMapCompileSdkVersion=36 \
  -PfictionalMapTargetSdkVersion=36
```

El archivo queda en `example/android/app/build/outputs/apk/release/app-release.apk`. Es una demo firmada con la clave de desarrollo de la plantilla. Mantén el NDK 28 indicado: usar NDK 27 puede compilar pero causar un fallo de carga C++ al arrancar con RN 0.89.1.

Para iOS:

```bash
cd example/ios
bundle install
bundle exec pod install
cd ../..
npm run example:ios
```

Si Bundler no encuentra el Gemfile desde `example/ios`, usa el de `example/Gemfile` (Bundler lo busca en los directorios superiores). También puedes abrir `example/ios/FictionalMapExample.xcworkspace` en Xcode después de instalar Pods.

La demo permite arrastrar el mapa en ambos ejes y generar nuevas zonas al continuar desplazándose. Muestra el mapa a pantalla completa, sin textos de presentación ni tarjetas superpuestas. Un botón en la esquina superior izquierda abre un drawer con semilla, paisaje, tamaño de parques, paleta, densidad y capas. El panel se cierra con la X, tocando el fondo o con Atrás en Android. Para comprobar funcionamiento sin Metro y en modo avión, compila una variante Release: los builds de desarrollo necesitan Metro para cargar JavaScript. El mapa no usa red en ninguna variante.

## Cómo funciona

1. TypeScript construye una cuadrícula con separación variable y, opcionalmente, un río o una autopista. Dos corredores de cruces conectan ambos lados.
2. Se eliminan las calles que invadirían el río o la autopista, salvo puentes y pasos elevados. Sin corredor, la ciudad rellena también la zona central. Se conserva una sola red conectada.
3. Los parques grandes se reservan antes de crear las calles y abarcan varias manzanas; se eliminan sus calles interiores y se conservan las perimetrales. El resto se subdivide en edificios o pequeños parques, sin invadir los corredores.
4. Una búsqueda en el grafo produce la ruta ilustrativa. No se consulta ningún servicio de navegación.
5. Una escena JSON acotada cruza Fabric cuando cambia la configuración. En modo interactivo se preparan nueve zonas vecinas; al cruzar la cámara a otra zona, un evento nativo solicita la nueva ventana. Los trazados ya preparados se reutilizan.

Android utiliza Kotlin y `Canvas`/`Path`. iOS utiliza Objective-C++ y UIKit/Core Graphics; Objective-C++ conecta directamente con los tipos C++ de Fabric sin una capa Swift adicional. No se incluyen WebViews, SVG en tiempo de ejecución, imágenes de mapas, Skia ni Compose. React y React Native son peer dependencies; el paquete no añade dependencias JavaScript de producción.

El arrastre se procesa en Kotlin o con un `UIPanGestureRecognizer` de iOS. Mover el dedo no actualiza el estado de React por fotograma: la cámara y el dibujo son nativos. JavaScript recibe solicitudes sólo cuando cambia la zona central. Cada instancia limita a 25 zonas sus cachés JavaScript y nativa. Al volver a una zona expulsada, se reconstruye a partir de su semilla y coordenadas.

Las calles comparten sus ejes y jerarquía en los bordes. El río y la autopista vertical recorren una columna continua. Con `highwayOrientation="horizontal"`, la autopista recorre una fila continua. El generador incorpora avenidas diagonales, glorietas, árboles y senderos en parques grandes según la semilla y el espacio disponible. La ruta ilustrativa permanece en la zona inicial. Cambiar paleta o capas conserva la posición; cambiar semilla, densidad, paisaje, parques o modo interactivo vuelve al origen de la nueva ciudad.

Mientras llega una ventana nueva, la cámara permanece dentro del área ya preparada para evitar bordes vacíos. La generación y el parseo ocurren de forma síncrona y aún necesitan mediciones en dispositivos de gama baja, especialmente en densidad alta. Evita cambiar la semilla en cada render o montar muchas instancias a la vez sin medir.

## Alcance de esta versión

Es un mapa decorativo con arrastre XY opcional, sin coordenadas reales, GPS, navegación real, zoom o inercia. El mundo es extensible bajo demanda, con un límite de seguridad de aproximadamente un millón de zonas por eje y lado; no se reserva toda esa geometría. La cuadrícula es urbana y varía por semilla; todavía no simula trazados orgánicos o distintos estilos de ciudad. No hay garantía de que todas las ciudades se distingan a simple vista.

El tamaño del tarball npm **no equivale** al aumento del APK/IPA. Hay que medir por separado el tamaño de la app compilada, memoria, tiempo de generación y renderizado; no se prometen cifras de rendimiento antes de medirlas.

## Desarrollo y publicación

- `npm run verify`: tipos de librería y demo, 19 pruebas, que incluyen las configuraciones de ciudad, continuidad entre zonas, coordenadas negativas, regeneración y caché acotada, además de compilación TypeScript.
- `npm run preview`: genera nueve SVGs de diagnóstico de paletas y paisajes en `preview/` desde el mismo generador. Son vistas de geometría, no capturas nativas.
- `npm pack --dry-run`: revisa el contenido del paquete. La demo, las pruebas y los builds nativos quedan fuera.
- [RELEASE.md](./RELEASE.md): metadatos y validación necesarios antes de publicar.

Creado por [Gabriel Alarcon](https://github.com/Galarcon128). Licencia [MIT](./LICENSE).

[Reportar un problema](https://github.com/Galarcon128/react-native-fictional-map/issues) · [Changelog](./CHANGELOG.md)
