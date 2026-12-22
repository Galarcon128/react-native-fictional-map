import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';
import {codegenNativeComponent} from 'react-native';

type ViewportRequest = Readonly<{
  worldKey: string;
  tileX: CodegenTypes.Int32;
  tileY: CodegenTypes.Int32;
}>;

export interface NativeProps extends ViewProps {
  sceneJSON: string;
  paletteJSON: string;
  interactive?: boolean;
  autoPanSpeed?: CodegenTypes.Double;
  autoPanX?: CodegenTypes.Double;
  autoPanY?: CodegenTypes.Double;
  onViewportRequest?: CodegenTypes.DirectEventHandler<ViewportRequest>;
  showLabels?: boolean;
  showRoute?: boolean;
}
export default codegenNativeComponent<NativeProps>('RNFictionalMap') as HostComponent<NativeProps>;
