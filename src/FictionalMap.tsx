import React, {memo, useCallback, useMemo, useRef, useState} from 'react';
import {Platform, StyleSheet, View} from 'react-native';
import type {NativeSyntheticEvent} from 'react-native';
import NativeMap from './specs/FictionalMapNativeComponent';
import {generateMap, MAX_TILE_INDEX, normalizeSeed} from './generator';
import {MapWorld} from './world';
import {palettes} from './themes';
import type {FictionalMapProps} from './types';

type ViewportRequest = {worldKey: string; tileX: number; tileY: number};

/** Native drawing and optional native panning, with bounded offline tile generation. */
export const FictionalMap = memo(function FictionalMap({
  seed = 42, theme = 'light', density = 'medium', showLabels = true,
  showRoute = false, feature = 'river', parkSize = 'small', interactive = false,
  style, accessible = false, accessibilityLabel, children, ...viewProps
}: FictionalMapProps) {
  const normalizedSeed = normalizeSeed(seed);
  const epoch = useRef(0);
  const world = useMemo(() => new MapWorld(normalizedSeed, density, {feature, parkSize},
    `${normalizedSeed}:${density}:${feature}:${parkSize}:${interactive}:${++epoch.current}`),
  [normalizedSeed, density, feature, parkSize, interactive]);
  const [viewport, setViewport] = useState<ViewportRequest>({worldKey: '', tileX: 0, tileY: 0});
  const tileX = viewport.worldKey === world.worldKey ? viewport.tileX : 0;
  const tileY = viewport.worldKey === world.worldKey ? viewport.tileY : 0;
  const sceneJSON = useMemo(() => JSON.stringify(interactive ? world.packet(tileX, tileY) :
    generateMap(normalizedSeed, density, {feature, parkSize})),
  [interactive, world, tileX, tileY, normalizedSeed, density, feature, parkSize]);
  const paletteJSON = useMemo(() => JSON.stringify(palettes[theme]), [theme]);
  const requestViewport = useCallback(({nativeEvent: next}: NativeSyntheticEvent<ViewportRequest>) => {
    if (next.worldKey !== world.worldKey || !Number.isInteger(next.tileX) || !Number.isInteger(next.tileY) ||
      Math.abs(next.tileX) >= MAX_TILE_INDEX || Math.abs(next.tileY) >= MAX_TILE_INDEX) return;
    setViewport(previous => previous.worldKey === next.worldKey && previous.tileX === next.tileX &&
      previous.tileY === next.tileY ? previous : next);
  }, [world]);
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
    throw new Error('FictionalMap supports native Android and iOS builds only.');
  }
  return (
    <View {...viewProps} style={[styles.container, style]} accessible={accessible}
      accessibilityLabel={accessibilityLabel ?? (accessible ? 'Mapa ficticio decorativo' : undefined)}>
      <NativeMap style={StyleSheet.absoluteFill} sceneJSON={sceneJSON} paletteJSON={paletteJSON}
        showLabels={showLabels} showRoute={showRoute} interactive={interactive}
        onViewportRequest={interactive ? requestViewport : undefined}
        pointerEvents={interactive ? 'auto' : 'none'} accessible={false} />
      {children}
    </View>
  );
});
const styles = StyleSheet.create({container: {overflow: 'hidden'}});
