import type {MapTheme} from './types';
export interface Palette {
  land: string; building: string; park: string; water: string;
  roadCasing: string; road: string; arterial: string; label: string; route: string;
  highway: string; highwayMarking: string; highwayMedian: string;
}
export const palettes: Record<MapTheme, Palette> = {
  light: {land: '#F3F1EB', building: '#E2DFD6', park: '#C8DDB8', water: '#ACD6E4',
    roadCasing: '#DAD5CA', road: '#FFFFFF', arterial: '#F9E5AF', label: '#52694E', route: '#377AF5', highway: '#89969D', highwayMarking: '#FFFFFF', highwayMedian: '#E9CF8D'},
  dark: {land: '#17252B', building: '#22353D', park: '#244C42', water: '#153B51',
    roadCasing: '#142128', road: '#42545C', arterial: '#66766E', label: '#B2CBBE', route: '#74BEFF', highway: '#586A78', highwayMarking: '#D9E6EE', highwayMedian: '#AEB69B'},
  sand: {land: '#F2E8D5', building: '#E3D3B8', park: '#C6D0A1', water: '#91C9CA',
    roadCasing: '#D6C4A7', road: '#FFF8E9', arterial: '#EEC985', label: '#6B7051', route: '#C36B42', highway: '#A09585', highwayMarking: '#FFF8E9', highwayMedian: '#E8C87C'},
};
