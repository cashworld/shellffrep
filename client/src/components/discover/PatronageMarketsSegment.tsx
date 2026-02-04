import { useEffect, useState } from 'react';
import { Crown } from 'lucide-react';
import { PatronageListing } from '../../types';
import { HorizontalScrollSegment } from '../HorizontalScrollSegment';
import { PatronageListingCard } from '../PatronageListingCard';
import { apiClient } from '../../services/api';

interface PatronageMarketsSegmentProps {
  onNavigate: (view: any, params?: any) => void;
}

export const PatronageMarketsSegment: React.FC<PatronageMarketsSegmentProps> = ({ onNavigate }) => {
  const [listings, setListings] = useState<PatronageListing[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    apiClient.get<PatronageListing[]>('/patronage/featured')
      .then(data => {
        setListings(data);
        setIsLoading(false);
      })
      .catch(() => {
        setIsLoading(false);
      });
  }, []);

  if (isLoading) {
    return (
      <section className="animate-pulse">
        <div className="h-8 bg-shellff-gray/20 rounded w-48 mb-6"></div>
        <div className="flex gap-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="w-64 shrink-0">
              <div className="aspect-square bg-shellff-gray/20 rounded-2xl mb-3"></div>
              <div className="h-10 bg-shellff-gray/20 rounded-xl"></div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (listings.length === 0) {
    return null;
  }

  return (
    <section data-testid="section-patronage-markets">
      <div className="flex justify-between items-center mb-6 gap-4">
        <h3 
          className="text-xl font-bold text-white flex items-center gap-2"
          style={{ fontFamily: 'Inter, sans-serif' }}
        >
          <Crown 
            size={24} 
            className="fill-[#FFD700] text-[#FFD700]" 
          /> 
          Patronage Markets
        </h3>
        <button 
          className="text-sm font-bold transition-colors whitespace-nowrap"
          style={{ 
            color: '#FFD700', 
            fontFamily: 'Inter, sans-serif',
            textDecoration: 'none'
          }}
          onMouseEnter={(e) => e.currentTarget.style.color = '#FFE599'}
          onMouseLeave={(e) => e.currentTarget.style.color = '#FFD700'}
          onClick={() => onNavigate('market', { tab: 'patronage' })}
          data-testid="link-view-all-markets"
        >
          View All Markets
        </button>
      </div>
      
      <HorizontalScrollSegment>
        {listings.map(listing => (
          <PatronageListingCard
            key={listing.id}
            listing={listing}
            onClick={() => onNavigate('market', { tab: 'patronage', listingId: listing.id })}
          />
        ))}
      </HorizontalScrollSegment>
    </section>
  );
};
