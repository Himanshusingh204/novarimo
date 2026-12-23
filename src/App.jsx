import React from 'react';
import Navbar from './components/Navbar/Navbar';
import ProductGallery from './components/ProductGallery/ProductGallery';
import ProductDetails from './components/ProductDetails/ProductDetails';

// Import local CSS
import './index.css';

function App() {
  // Mock product images
  const productImages = [
    'https://images.unsplash.com/photo-1523170335258-f5ed11844a49?q=80&w=800&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1524592094714-0f0654e20314?q=80&w=800&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1542496658-e33a6d0d50f6?q=80&w=800&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1614164185128-e4ec99c436d7?q=80&w=800&auto=format&fit=crop'
  ];

  return (
    <>
      <Navbar />
      
      <main className="main-content">
        <div className="container">
          <div className="product-layout">
            <div className="gallery-section">
              <ProductGallery images={productImages} />
            </div>
            <div className="details-section">
              <ProductDetails />
            </div>
          </div>
        </div>
      </main>

      <style>{`
        .main-content {
          padding-top: 120px;
          padding-bottom: 80px;
          min-height: 100vh;
        }

        .product-layout {
          display: grid;
          grid-template-columns: 1fr;
          gap: 48px;
        }

        @media (min-width: 1024px) {
          .product-layout {
            grid-template-columns: 1.2fr 1fr;
            align-items: start;
          }
          
          .details-section {
            position: sticky;
            top: 120px;
          }
        }
      `}</style>
    </>
  );
}

export default App;
