import { PatronageListing } from '../types';

interface PatronageListingCardProps {
  listing: PatronageListing;
  onClick: () => void;
}

export const PatronageListingCard: React.FC<PatronageListingCardProps> = ({ listing, onClick }) => {
  const lowestTier = listing.tiers.length > 0 
    ? listing.tiers.reduce((a, b) => a.price < b.price ? a : b)
    : null;

  return (
    <div 
      className="snap-start shrink-0 w-64 group cursor-pointer" 
      onClick={onClick}
      data-testid={`card-patronage-${listing.id}`}
    >
      <div className="aspect-square relative rounded-2xl overflow-hidden mb-3 shadow-lg border border-shellff-gray group-hover:border-[#FFD700] transition-all duration-300">
        <img 
          src={listing.contentArt} 
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" 
          alt={listing.contentTitle} 
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-end p-4">
          <div className="translate-y-2 group-hover:translate-y-0 transition-transform">
            <h4 className="text-lg font-bold text-white truncate">{listing.contentTitle}</h4>
            <p className="text-sm text-shellff-neutral">{listing.creatorName}</p>
            {lowestTier && (
              <p className="text-xs text-[#FFD700] mt-1 font-medium">
                From {listing.currency === 'USD' ? '$' : ''}{lowestTier.price.toLocaleString()} {listing.currency !== 'USD' ? listing.currency : ''}
              </p>
            )}
          </div>
        </div>
        <div className="absolute top-3 right-3 bg-[#FFD700] text-black text-[10px] font-bold px-2 py-1 rounded uppercase shadow-lg">
          {listing.tiers.length} {listing.tiers.length === 1 ? 'Tier' : 'Tiers'}
        </div>
      </div>
      <button 
        className="w-full py-2 text-sm font-medium text-[#FFD700] border border-[#FFD700]/30 rounded-xl hover:bg-[#FFD700]/10 transition-colors"
        data-testid={`button-view-tiers-${listing.id}`}
      >
        View Tiers
      </button>
    </div>
  );
};
