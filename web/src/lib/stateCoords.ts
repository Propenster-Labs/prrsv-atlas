export interface StateGeo {
  name: string;
  /** Geographic centroid for fallback focus / panning. */
  lat: number;
  lng: number;
  /** Interior bottom-right anchor verified inside the state polygon so sequence counts
   *  sit cleanly inside each state without covering Google Maps centered state labels. */
  labelLat: number;
  labelLng: number;
}

/** All 50 US states + DC with polygon-verified bottom-right interior label anchors. */
export const STATE_COORDS: Record<string, StateGeo> = {
  AK: { name: "Alaska", lat: 64.2008, lng: -149.4937, labelLat: 60.9431, labelLng: -142.9816 },
  AL: { name: "Alabama", lat: 32.8067, lng: -86.7911, labelLat: 31.5437, labelLng: -85.7033 },
  AR: { name: "Arkansas", lat: 34.9697, lng: -92.3731, labelLat: 33.5589, labelLng: -91.9515 },
  AZ: { name: "Arizona", lat: 34.0489, lng: -111.0937, labelLat: 32.2343, labelLng: -110.0921 },
  CA: { name: "California", lat: 36.7783, lng: -119.4179, labelLat: 33.6133, labelLng: -115.7707 },
  CO: { name: "Colorado", lat: 39.5501, lng: -105.7821, labelLat: 37.7237, labelLng: -102.9997 },
  CT: { name: "Connecticut", lat: 41.6032, lng: -73.0877, labelLat: 41.5429, labelLng: -72.1060 },
  DC: { name: "District of Columbia", lat: 38.9072, lng: -77.0369, labelLat: 38.8925, labelLng: -76.9802 },
  DE: { name: "Delaware", lat: 38.9108, lng: -75.5277, labelLat: 38.5771, labelLng: -75.2152 },
  FL: { name: "Florida", lat: 27.9944, lng: -81.7603, labelLat: 26.0566, labelLng: -80.7222 },
  GA: { name: "Georgia", lat: 32.1656, lng: -82.9001, labelLat: 31.7290, labelLng: -82.2804 },
  HI: { name: "Hawaii", lat: 19.8968, lng: -155.5828, labelLat: 19.4882, labelLng: -155.0644 },
  IA: { name: "Iowa", lat: 41.8780, lng: -93.0977, labelLat: 41.0890, labelLng: -91.7641 },
  ID: { name: "Idaho", lat: 44.0682, lng: -114.7420, labelLat: 42.7913, labelLng: -112.1733 },
  IL: { name: "Illinois", lat: 40.6331, lng: -89.3985, labelLat: 37.8630, labelLng: -88.7718 },
  IN: { name: "Indiana", lat: 40.2672, lng: -86.1349, labelLat: 39.3231, labelLng: -85.6163 },
  KS: { name: "Kansas", lat: 39.0119, lng: -98.4842, labelLat: 37.5415, labelLng: -95.2874 },
  KY: { name: "Kentucky", lat: 37.8393, lng: -84.2700, labelLat: 37.2666, labelLng: -83.8321 },
  LA: { name: "Louisiana", lat: 30.9843, lng: -91.9623, labelLat: 29.9206, labelLng: -90.6056 },
  MA: { name: "Massachusetts", lat: 42.4072, lng: -71.3824, labelLat: 41.6865, labelLng: -70.5864 },
  MD: { name: "Maryland", lat: 39.0458, lng: -76.6413, labelLat: 38.2390, labelLng: -75.4509 },
  ME: { name: "Maine", lat: 45.2538, lng: -69.4455, labelLat: 44.9593, labelLng: -67.9119 },
  MI: { name: "Michigan", lat: 44.3148, lng: -85.6024, labelLat: 42.4349, labelLng: -84.0169 },
  MN: { name: "Minnesota", lat: 46.7296, lng: -94.6859, labelLat: 44.0361, labelLng: -92.7302 },
  MO: { name: "Missouri", lat: 37.9643, lng: -91.8318, labelLat: 37.1522, labelLng: -90.3397 },
  MS: { name: "Mississippi", lat: 32.3547, lng: -89.3985, labelLat: 30.9474, labelLng: -89.0636 },
  MT: { name: "Montana", lat: 46.8797, lng: -110.3626, labelLat: 45.8597, labelLng: -105.4063 },
  NC: { name: "North Carolina", lat: 35.7596, lng: -79.0193, labelLat: 34.2821, labelLng: -78.2575 },
  ND: { name: "North Dakota", lat: 47.5515, lng: -101.0020, labelLat: 46.4908, labelLng: -97.5815 },
  NE: { name: "Nebraska", lat: 41.4925, lng: -99.9018, labelLat: 40.6155, labelLng: -96.6979 },
  NH: { name: "New Hampshire", lat: 43.1939, lng: -71.5724, labelLat: 43.1110, labelLng: -71.2476 },
  NJ: { name: "New Jersey", lat: 40.0583, lng: -74.4057, labelLat: 39.8005, labelLng: -74.4305 },
  NM: { name: "New Mexico", lat: 34.5199, lng: -105.8701, labelLat: 32.8776, labelLng: -104.1008 },
  NV: { name: "Nevada", lat: 38.8026, lng: -116.4194, labelLat: 36.9101, labelLng: -115.2618 },
  NY: { name: "New York", lat: 43.2994, lng: -74.2179, labelLat: 41.4591, labelLng: -74.0161 },
  OH: { name: "Ohio", lat: 40.4173, lng: -82.9071, labelLat: 39.9592, labelLng: -81.4957 },
  OK: { name: "Oklahoma", lat: 35.4676, lng: -97.5164, labelLat: 34.7074, labelLng: -95.4041 },
  OR: { name: "Oregon", lat: 43.8041, lng: -120.5542, labelLat: 42.7665, labelLng: -118.1184 },
  PA: { name: "Pennsylvania", lat: 41.2033, lng: -77.1945, labelLat: 40.2432, labelLng: -75.6228 },
  RI: { name: "Rhode Island", lat: 41.5801, lng: -71.4774, labelLat: 41.4638, labelLng: -71.6141 },
  SC: { name: "South Carolina", lat: 33.8361, lng: -81.1637, labelLat: 33.1838, labelLng: -80.5042 },
  SD: { name: "South Dakota", lat: 43.9695, lng: -99.9018, labelLat: 43.3521, labelLng: -97.3009 },
  TN: { name: "Tennessee", lat: 35.5175, lng: -86.5804, labelLat: 35.4848, labelLng: -84.8185 },
  TX: { name: "Texas", lat: 31.9686, lng: -99.9018, labelLat: 28.0587, labelLng: -98.2962 },
  UT: { name: "Utah", lat: 39.3210, lng: -111.0937, labelLat: 37.7958, labelLng: -110.0664 },
  VA: { name: "Virginia", lat: 37.4316, lng: -78.6569, labelLat: 37.2049, labelLng: -77.4651 },
  VT: { name: "Vermont", lat: 44.5588, lng: -72.5778, labelLat: 42.9887, labelLng: -72.8625 },
  WA: { name: "Washington", lat: 47.7511, lng: -120.7401, labelLat: 46.4908, labelLng: -117.8034 },
  WI: { name: "Wisconsin", lat: 43.7844, lng: -88.7879, labelLat: 43.1023, labelLng: -88.7605 },
  WV: { name: "West Virginia", lat: 38.5976, lng: -80.4549, labelLat: 37.9053, labelLng: -80.9507 },
  WY: { name: "Wyoming", lat: 43.0760, lng: -107.2903, labelLat: 41.8174, labelLng: -105.1666 },
};

export const STATE_NAMES: Record<string, string> = Object.fromEntries(
  Object.entries(STATE_COORDS).map(([code, geo]) => [code, geo.name])
);
