import { useState } from 'react';
import { ZoomIn } from 'lucide-react';
import { Dialog } from '../ui';
import './ProductGallery.css';

export default function ProductGallery({ images, name }) {
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState(false);
  if (!images.length) return <div className="main-image-container" />;
  return (
    <div className="product-gallery">
      <button className="main-image-container" onClick={() => setZoom(true)} aria-label={`Enlarge photo of ${name}`}>
        <img key={active} src={images[active]} alt={`${name}, view ${active + 1}`} className="main-image" width="960" height="1200" fetchPriority="high" />
        <ZoomIn className="zoom-hint" size={20} aria-hidden="true" />
      </button>
      {images.length > 1 && (
        <div className="thumbnail-list">
          {images.map((img, i) => (
            <button key={img} className={`thumbnail-btn ${active === i ? 'active' : ''}`} onClick={() => setActive(i)} aria-label={`Show view ${i + 1}`} aria-pressed={active === i}>
              <img src={img} alt="" width="96" height="120" />
            </button>
          ))}
        </div>
      )}
      <Dialog open={zoom} onClose={() => setZoom(false)} title={name} className="zoom-dialog">
        <img src={images[active]} alt={`${name}, enlarged`} />
      </Dialog>
    </div>
  );
}
