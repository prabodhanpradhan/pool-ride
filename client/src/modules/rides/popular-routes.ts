import type { SearchPoint } from './search-criteria';

function city(name: string, state: string, latitude: number, longitude: number): SearchPoint {
  return { id: `city:${name.toLowerCase()}`, name, displayName: `${name}, ${state}, India`, latitude, longitude };
}

const CITIES = {
  bengaluru: city('Bengaluru', 'Karnataka', 12.9716, 77.5946),
  chennai: city('Chennai', 'Tamil Nadu', 13.0827, 80.2707),
  mumbai: city('Mumbai', 'Maharashtra', 19.076, 72.8777),
  pune: city('Pune', 'Maharashtra', 18.5204, 73.8567),
  delhi: city('New Delhi', 'Delhi', 28.6139, 77.209),
  jaipur: city('Jaipur', 'Rajasthan', 26.9124, 75.7873),
  hyderabad: city('Hyderabad', 'Telangana', 17.385, 78.4867),
  mysuru: city('Mysuru', 'Karnataka', 12.2958, 76.6394),
  chandigarh: city('Chandigarh', 'Chandigarh', 30.7333, 76.7794),
  puducherry: city('Puducherry', 'Puducherry', 11.9416, 79.8083),
  ahmedabad: city('Ahmedabad', 'Gujarat', 23.0225, 72.5714),
  vadodara: city('Vadodara', 'Gujarat', 22.3072, 73.1812),
  kochi: city('Kochi', 'Kerala', 9.9312, 76.2673),
  trivandrum: city('Thiruvananthapuram', 'Kerala', 8.5241, 76.9366),
};

export const POPULAR_ROUTES: { from: SearchPoint; to: SearchPoint }[] = [
  { from: CITIES.bengaluru, to: CITIES.chennai },
  { from: CITIES.mumbai, to: CITIES.pune },
  { from: CITIES.delhi, to: CITIES.jaipur },
  { from: CITIES.hyderabad, to: CITIES.bengaluru },
  { from: CITIES.bengaluru, to: CITIES.mysuru },
  { from: CITIES.delhi, to: CITIES.chandigarh },
  { from: CITIES.chennai, to: CITIES.puducherry },
  { from: CITIES.ahmedabad, to: CITIES.vadodara },
  { from: CITIES.kochi, to: CITIES.trivandrum },
];
