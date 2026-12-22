import type {ViewProps} from 'react-native';

export type Density = 'low' | 'medium' | 'high';
export type MapFeature = 'river' | 'highway' | 'none';
export type HighwayOrientation = 'vertical' | 'horizontal';
export type ParkSize = 'small' | 'large' | 'mixed';
export interface GenerateMapOptions {feature?: MapFeature; parkSize?: ParkSize; highwayOrientation?: HighwayOrientation}
export type MapTheme = 'light' | 'dark' | 'sand';
export interface AutoPan {
  /** Screen points per second. Nonpositive or nonfinite values stop movement. */
  speed: number;
  /** Camera direction; positive x is right, positive y is down. Normalized internally. */
  direction: {x: number; y: number};
}
export interface FictionalMapProps extends ViewProps {
  /** Identical seed and generation options produce identical geometry. Default: 42. */
  seed?: number;
  theme?: MapTheme;
  density?: Density;
  /** Central landscape feature. Default: river. */
  feature?: MapFeature;
  /** Small block parks, large parks spanning blocks, or both. Default: small. */
  parkSize?: ParkSize;
  highwayOrientation?: HighwayOrientation;
  /** Enable native XY dragging and deterministic world streaming. Default: false. */
  interactive?: boolean;
  /** Native continuous movement. Touch pauses it; resumes 1 second after release. */
  autoPan?: AutoPan;
  showLabels?: boolean;
  /** A decorative route that follows the generated street network. */
  showRoute?: boolean;
}
export type Point = readonly [number, number];
export interface MapRect {x: number; y: number; w: number; h: number}
export interface Road {a: number; b: number; major: boolean; bridge: boolean}
export interface MapLabel {x: number; y: number; text: string}
/** Internal normalized world, shared by both native renderers. Not geographic data. */
export interface MapScene {
  version: 2;
  feature: MapFeature;
  size: number;
  seed: number;
  river: Point[];
  riverWidth: number;
  highway: Point[];
  highwayWidth: number;
  highwayOrientation: HighwayOrientation;
  roundabouts: {node: number; radius: number}[];
  trees: [number, number, number][];
  paths: Point[][];
  routeLine: Point[];
  nodes: Point[];
  roads: Road[];
  buildings: MapRect[];
  parks: MapRect[];
  labels: MapLabel[];
  route: number[];
}
