import React from 'react';
import type { MediaItem } from '../api/client';
import MovieCard from './MovieCard';

interface RecommendationGridProps {
    items: MediaItem[];
    seed?: MediaItem;
}

const RecommendationGrid: React.FC<RecommendationGridProps> = ({ items, seed }) => {
    return (
        <section>
            {/* Seed / Query Card */}
            {seed && (
                <div className="mb-8">
                    <p className="text-xs font-semibold uppercase tracking-widest text-gray-600 mb-3">
                        Because you searched
                    </p>
                    <div
                        className="flex items-center gap-4 p-4 rounded-2xl"
                        style={{
                            background: 'rgba(168,85,247,0.06)',
                            border: '1px solid rgba(168,85,247,0.2)',
                        }}
                    >
                        {seed.poster_url ? (
                            <img
                                src={seed.poster_url}
                                alt={seed.title}
                                className="w-14 h-20 object-cover rounded-lg flex-shrink-0"
                            />
                        ) : (
                            <div className="w-14 h-20 rounded-lg bg-purple-900/40 flex items-center justify-center text-2xl flex-shrink-0">
                                {seed.media_type === 'tv' ? '📺' : '🎬'}
                            </div>
                        )}
                        <div>
                            <h2 className="font-bold text-white text-base">{seed.title}</h2>
                            <p className="text-xs text-gray-500 mt-0.5">{seed.release_year}</p>
                            {seed.genres.length > 0 && (
                                <div className="flex flex-wrap gap-1.5 mt-2">
                                    {seed.genres.map(g => (
                                        <span key={g} className="genre-tag">{g}</span>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Results header */}
            <div className="flex items-center justify-between mb-5">
                <h2 className="text-sm font-semibold uppercase tracking-widest text-gray-500">
                    Recommendations
                </h2>
                <span className="text-xs text-gray-700 font-medium">{items.length} matches</span>
            </div>

            {/* Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {items.map((item, i) => (
                    <MovieCard key={item.id} item={item} index={i} />
                ))}
            </div>
        </section>
    );
};

export default RecommendationGrid;
