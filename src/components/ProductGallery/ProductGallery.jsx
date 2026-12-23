import React, { useState } from 'react';
import './ProductGallery.css';

const ProductGallery = ({ images }) => {
  const [activeImage, setActiveImage] = useState(0);

  return (
    <div className="product-gallery">
      <div className="main-image-container glass-panel">
        <img 
          src={images[activeImage]} 
          alt="Product view" 
          className="main-image animate-fade-in"
          key={activeImage} // Force re-render for animation
        />
      </div>
      
      <div className="thumbnail-list">
        {images.map((img, index) => (
          <button 
            key={index}
            className={`thumbnail-btn ${activeImage === index ? 'active' : ''}`}
            onClick={() => setActiveImage(index)}
          >
            <div className="thumbnail-container">
              <img src={img} alt={`Thumbnail ${index + 1}`} className="thumbnail-image" />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

export default ProductGallery;
