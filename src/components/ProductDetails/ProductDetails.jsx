import React, { useState } from 'react';
import { ShoppingBag, Heart, ShieldCheck, Truck } from 'lucide-react';
import './ProductDetails.css';

const ProductDetails = () => {
  const [selectedSize, setSelectedSize] = useState('42mm');
  const [isAdding, setIsAdding] = useState(false);

  const handleAddToCart = () => {
    setIsAdding(true);
    setTimeout(() => {
      setIsAdding(false);
    }, 1500);
  };

  return (
    <div className="product-details">
      <div className="product-header">
        <span className="product-category">Men's Timepieces</span>
        <h1 className="product-title text-gradient">Aura Chronograph Elite</h1>
        <div className="product-price">$2,499</div>
      </div>

      <p className="product-description">
        Meticulously crafted with a polished titanium case and scratch-resistant sapphire crystal. The Elite features a self-winding mechanical movement visible through the exhibition case back, making it a masterpiece of modern horology.
      </p>

      <div className="product-options">
        <div className="option-group">
          <label className="option-label">Select Size</label>
          <div className="size-selector">
            {['38mm', '40mm', '42mm'].map(size => (
              <button 
                key={size}
                className={`size-btn ${selectedSize === size ? 'active' : ''}`}
                onClick={() => setSelectedSize(size)}
              >
                {size}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="product-actions">
        <button 
          className={`add-to-cart-btn ${isAdding ? 'adding' : ''}`}
          onClick={handleAddToCart}
          disabled={isAdding}
        >
          {isAdding ? (
            <span className="btn-content">Added to Cart</span>
          ) : (
            <span className="btn-content">
              <ShoppingBag size={20} />
              Add to Cart
            </span>
          )}
        </button>
        <button className="wishlist-btn glass-panel" aria-label="Add to Wishlist">
          <Heart size={24} />
        </button>
      </div>

      <div className="product-benefits">
        <div className="benefit-item">
          <ShieldCheck size={20} className="benefit-icon" />
          <span>5-Year International Warranty</span>
        </div>
        <div className="benefit-item">
          <Truck size={20} className="benefit-icon" />
          <span>Complimentary Express Shipping</span>
        </div>
      </div>
    </div>
  );
};

export default ProductDetails;
