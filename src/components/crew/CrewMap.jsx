import { MapPin, Navigation, Plus, Minus, LocateFixed, Home, Coffee } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
export default function CrewMap({ large = false, ghost = false, onWaypoint }) {
  const [zoom, setZoom] = useState(1);
  return <div className={`crew-map ${large ? 'large-map' : ''}`}>
    <div className={`map-world zoom-${zoom}`}>
      <svg viewBox="0 0 660 400" preserveAspectRatio="xMidYMid slice" aria-label="Illustrated Beirut crew map" role="img">
        <rect width="660" height="400" className="map-land"/>
        <path d="M0 0H155L135 60 174 115 131 185 152 240 108 300 92 400H0Z" className="map-water"/>
        <g className="map-blocks">{Array.from({length: 8}, (_, r) => Array.from({length: 8}, (_, c) => <rect key={`${r}-${c}`} x={175+c*65} y={-20+r*63} width={46} height={43} rx="3"/>))}</g>
        <g className="map-streets"><path d="M159-10L182 66 160 140 183 207 131 310 130 420M230-10L235 410M303-10L302 410M372-10L365 410M435-10L433 410M505-10L501 410M572-10L565 410M630-10L628 410M110 50L680 50M150 112L680 112M145 175L680 175M130 237L680 237M110 301L680 301M88 365L680 365"/></g>
        <path d="M302 315L302 238L235 238L235 175L365 175L365 112L430 112" className="gps-route"/>
        <text x="34" y="230" className="sea-label" transform="rotate(-75 34 230)">MEDITERRANEAN SEA</text>
        <text x="415" y="280" className="map-label">HAMRA</text><text x="208" y="88" className="map-label small-label">AIN EL MREISSEH</text>
      </svg>
      {!ghost && <div className="map-you"><Navigation size={15} fill="currentColor"/></div>}
      <div className="map-person map-karim"><span>K</span></div><div className="map-person map-sarah"><span>S</span></div>
      <div className="map-waypoint"><MapPin size={23} fill="currentColor"/></div>
      <div className="safehouse"><Home size={17}/></div><div className="map-coffee"><Coffee size={17}/></div>
    </div>
    <div className="map-top"><span><span className="live-dot"/> {ghost ? 'GHOST MODE' : 'CREW RADAR'}</span><span>BEIRUT</span></div>
    <div className="map-compass">N<span>↑</span></div>
    <div className="map-controls"><Button variant="ghost" size="icon" aria-label="Zoom in" onClick={() => setZoom(Math.min(3,zoom+1))}><Plus/></Button><Button variant="ghost" size="icon" aria-label="Zoom out" onClick={() => setZoom(Math.max(1,zoom-1))}><Minus/></Button><Button variant="ghost" size="icon" aria-label="Recenter map" onClick={() => setZoom(1)}><LocateFixed/></Button></div>
    <Button className="map-destination" variant="ghost" onClick={onWaypoint}><MapPin size={16}/><span>Furn Beaino <small>Shared waypoint · 4 min away</small></span><span className="destination-distance">0.8 km ↗</span></Button>
  </div>;
}
