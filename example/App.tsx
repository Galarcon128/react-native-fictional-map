import React, {useEffect, useRef, useState} from 'react';
import {
  AccessibilityInfo, Animated, Easing, Modal, Pressable, ScrollView,
  StatusBar, StyleSheet, Switch, Text, useWindowDimensions, View,
} from 'react-native';
import {SafeAreaProvider, useSafeAreaInsets} from 'react-native-safe-area-context';
import {FictionalMap, type Density, type MapTheme, type MapFeature, type HighwayOrientation, type ParkSize} from 'react-native-fictional-map';

type Option<T extends string> = {value: T; label: string};
function Options<T extends string>({label, options, value, onChange}: {
  label: string; options: Option<T>[]; value: T; onChange: (value: T) => void;
}) {
  return <View style={styles.group}>
    <Text accessibilityRole="header" style={styles.groupLabel}>{label}</Text>
    <View style={styles.options}>
      {options.map(option => <Pressable key={option.value} accessibilityRole="button"
        accessibilityLabel={`${label}: ${option.label}`} accessibilityState={{selected: value === option.value}}
        onPress={() => onChange(option.value)}
        style={({pressed}) => [styles.chip, value === option.value && styles.chipActive, pressed && styles.pressed]}>
        <Text style={[styles.chipText, value === option.value && styles.chipTextActive]}>{option.label}</Text>
      </Pressable>)}
    </View>
  </View>;
}
function Toggle({label, value, onChange}: {label: string; value: boolean; onChange: (value: boolean) => void}) {
  return <View style={styles.toggleRow}>
    <Text style={styles.toggleLabel}>{label}</Text>
    <Switch accessibilityLabel={label} value={value} onValueChange={onChange}
      trackColor={{false: '#D7DDCF', true: '#6E9377'}} thumbColor="#FFFFFF" ios_backgroundColor="#D7DDCF" />
  </View>;
}
function Demo() {
  const [seed, setSeed] = useState(42);
  const [theme, setTheme] = useState<MapTheme>('light');
  const [density, setDensity] = useState<Density>('medium');
  const [feature, setFeature] = useState<MapFeature>('river');
  const [highwayOrientation, setHighwayOrientation] = useState<HighwayOrientation>('vertical');
  const [parkSize, setParkSize] = useState<ParkSize>('mixed');
  const [autoPan, setAutoPan] = useState(false);
  const [panSpeed, setPanSpeed] = useState(24);
  const [panDirection, setPanDirection] = useState('right');
  const [showRoute, setRoute] = useState(true);
  const [showLabels, setLabels] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;
  const insets = useSafeAreaInsets();
  const {width} = useWindowDimensions();
  const drawerWidth = Math.min(352, width * 0.88);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (mounted) setReduceMotion(value); });
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { mounted = false; listener.remove(); progress.stopAnimation(); };
  }, [progress]);

  const openDrawer = () => { progress.setValue(0); setDrawerVisible(true); };
  const animateOpen = () => Animated.timing(progress, {
    toValue: 1, duration: reduceMotion ? 0 : 240,
    easing: Easing.out(Easing.cubic), useNativeDriver: true,
  }).start();
  const closeDrawer = () => Animated.timing(progress, {
    toValue: 0, duration: reduceMotion ? 0 : 180,
    easing: Easing.in(Easing.cubic), useNativeDriver: true,
  }).start(({finished}) => { if (finished) setDrawerVisible(false); });

  return <View style={styles.page}>
    <StatusBar hidden />
    <View style={StyleSheet.absoluteFill} accessibilityElementsHidden={drawerVisible}
      importantForAccessibility={drawerVisible ? 'no-hide-descendants' : 'auto'}>
      <FictionalMap interactive seed={seed} theme={theme} density={density} feature={feature} highwayOrientation={highwayOrientation} parkSize={parkSize}
        autoPan={autoPan ? {speed: reduceMotion || drawerVisible ? 0 : panSpeed,
          direction: panDirection === 'right' ? {x: 1, y: 0} : panDirection === 'down' ? {x: 0, y: 1} : {x: 1, y: 1}} : undefined}
        showLabels={showLabels} showRoute={showRoute} style={StyleSheet.absoluteFill} testID="main-map" />
      <Pressable accessibilityRole="button" accessibilityLabel="Abrir opciones del mapa"
        accessibilityState={{expanded: drawerVisible}} testID="open-drawer" onPress={openDrawer}
        style={({pressed}) => [styles.menuButton, {top: insets.top + 16, left: insets.left + 16}, pressed && styles.pressed]}>
        <View pointerEvents="none" style={styles.menuGlyph}>
          <View style={styles.menuLine} /><View style={styles.menuLine} /><View style={styles.menuLine} />
        </View>
      </Pressable>
    </View>

    <Modal visible={drawerVisible} transparent animationType="none" statusBarTranslucent navigationBarTranslucent
      onShow={animateOpen} onRequestClose={closeDrawer} supportedOrientations={['portrait', 'landscape']}>
      <View style={styles.modalRoot}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, {opacity: progress}]}>
          <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button"
            accessibilityLabel="Cerrar menú" onPress={closeDrawer} testID="drawer-backdrop" />
        </Animated.View>
        <Animated.View accessibilityViewIsModal onAccessibilityEscape={closeDrawer} testID="map-drawer"
          style={[styles.drawer, {width: drawerWidth, paddingTop: insets.top + 16,
            paddingLeft: insets.left, transform: [{translateX: progress.interpolate({
              inputRange: [0, 1], outputRange: [-drawerWidth, 0],
            })}]}]}>
          <View style={styles.drawerHeader}>
            <Text accessibilityRole="header" style={styles.drawerTitle}>Opciones</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Cerrar opciones" testID="close-drawer"
              onPress={closeDrawer} style={({pressed}) => [styles.closeButton, pressed && styles.pressed]}>
              <View pointerEvents="none" style={styles.closeGlyph}>
                <View style={[styles.closeLine, styles.closeForward]} />
                <View style={[styles.closeLine, styles.closeBackward]} />
              </View>
            </Pressable>
          </View>
          <ScrollView style={styles.drawerScroll} contentContainerStyle={[styles.drawerContent, {paddingBottom: insets.bottom + 24}]}
            showsVerticalScrollIndicator={false}>
            <View style={styles.seedRow}><Text style={styles.seedLabel}>Semilla</Text><Text style={styles.seedValue}>{seed}</Text></View>
            <Pressable accessibilityRole="button" testID="regenerate-map" onPress={() => setSeed(s => (s + 1) >>> 0)}
              style={({pressed}) => [styles.generateButton, pressed && styles.pressed]}>
              <Text style={styles.generateText}>Generar otra ciudad</Text>
            </Pressable>
            <Options<MapFeature> label="Paisaje" value={feature} onChange={setFeature} options={[
              {value: 'river', label: 'Río'}, {value: 'highway', label: 'Autopista'}, {value: 'none', label: 'Ninguno'},
            ]} />
            {feature === 'highway' && <Options<HighwayOrientation> label="Orientación de autopista"
              value={highwayOrientation} onChange={setHighwayOrientation} options={[
                {value: 'vertical', label: 'Vertical'}, {value: 'horizontal', label: 'Horizontal'},
              ]} />}
            <Options<ParkSize> label="Zonas verdes" value={parkSize} onChange={setParkSize} options={[
              {value: 'small', label: 'Pequeñas'}, {value: 'large', label: 'Grandes'}, {value: 'mixed', label: 'Mixtas'},
            ]} />
            <Options<MapTheme> label="Paleta" value={theme} onChange={setTheme} options={[
              {value: 'light', label: 'Día'}, {value: 'dark', label: 'Noche'}, {value: 'sand', label: 'Arena'},
            ]} />
            <Options<Density> label="Densidad" value={density} onChange={setDensity} options={[
              {value: 'low', label: 'Abierta'}, {value: 'medium', label: 'Urbana'}, {value: 'high', label: 'Compacta'},
            ]} />
            <Toggle label="Movimiento automático" value={autoPan} onChange={setAutoPan} />
            <Options label="Velocidad" value={String(panSpeed)} onChange={value => setPanSpeed(Number(value))}
              options={[{value: '12', label: 'Lenta'}, {value: '24', label: 'Media'}, {value: '64', label: 'Rápida'}]} />
            <Options label="Dirección" value={panDirection} onChange={setPanDirection}
              options={[{value: 'right', label: 'Derecha'}, {value: 'down', label: 'Abajo'}, {value: 'diagonal', label: 'Diagonal'}]} />
            <View style={styles.layers}>
              <Text accessibilityRole="header" style={styles.groupLabel}>Capas</Text>
              <Toggle label="Ruta ilustrativa" value={showRoute} onChange={setRoute} />
              <Toggle label="Nombres" value={showLabels} onChange={setLabels} />
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  </View>;
}
export default function App() { return <SafeAreaProvider><Demo /></SafeAreaProvider>; }
const styles = StyleSheet.create({
  page: {flex: 1, backgroundColor: '#F3F1EB'},
  menuButton: {position: 'absolute', width: 52, height: 52, borderRadius: 18,
    backgroundColor: '#FCFCF8', alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: '#DFE5D8', elevation: 4,
    shadowColor: '#183126', shadowOpacity: 0.12, shadowOffset: {width: 0, height: 3}, shadowRadius: 12},
  menuGlyph: {width: 20, gap: 5}, menuLine: {height: 2, width: 20, borderRadius: 1, backgroundColor: '#264C3B'},
  modalRoot: {flex: 1}, backdrop: {backgroundColor: '#10261B66'},
  drawer: {position: 'absolute', top: 0, bottom: 0, left: 0, backgroundColor: '#F8F9F3',
    borderTopRightRadius: 24, borderBottomRightRadius: 24, overflow: 'hidden', elevation: 12,
    shadowColor: '#10261B', shadowOpacity: 0.15, shadowOffset: {width: 6, height: 0}, shadowRadius: 20},
  drawerHeader: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingLeft: 22, paddingRight: 12, paddingBottom: 14},
  drawerTitle: {fontSize: 25, fontWeight: '700', color: '#264C3B', letterSpacing: -0.8},
  closeButton: {height: 44, width: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 16},
  closeGlyph: {width: 20, height: 20, alignItems: 'center', justifyContent: 'center'},
  closeLine: {position: 'absolute', width: 20, height: 2, borderRadius: 1, backgroundColor: '#466450'},
  closeForward: {transform: [{rotate: '45deg'}]}, closeBackward: {transform: [{rotate: '-45deg'}]},
  drawerScroll: {flex: 1}, drawerContent: {paddingHorizontal: 22, gap: 22},
  seedRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  seedLabel: {color: '#7B8978', fontSize: 12}, seedValue: {color: '#466450', fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums']},
  generateButton: {backgroundColor: '#264C3B', paddingVertical: 15, borderRadius: 15, alignItems: 'center', marginTop: -10},
  generateText: {fontSize: 13, color: '#FFFFFF', fontWeight: '600'},
  group: {gap: 10}, groupLabel: {fontSize: 11, fontWeight: '700', letterSpacing: 1, color: '#7B8978'},
  options: {flexDirection: 'row', flexWrap: 'wrap', gap: 7},
  chip: {borderWidth: 1, borderColor: '#DFE3D7', borderRadius: 13, paddingHorizontal: 12, paddingVertical: 13, minHeight: 44, justifyContent: 'center'},
  chipActive: {backgroundColor: '#E3EBD9', borderColor: '#AEC7A2'}, chipText: {color: '#7A8373', fontSize: 12},
  chipTextActive: {color: '#2D583D', fontWeight: '700'},
  layers: {gap: 10, paddingTop: 4, borderTopWidth: 1, borderColor: '#E5E9DD'},
  toggleRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 46},
  toggleLabel: {fontSize: 13, color: '#466450', flex: 1}, pressed: {opacity: 0.7},
});
