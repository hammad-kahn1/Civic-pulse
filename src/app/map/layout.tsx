import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";

export default function MapLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
