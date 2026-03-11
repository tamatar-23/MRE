import React from 'react';
import type { MediaItem } from '../api/client';
import RatingRing from './RatingRing';

interface MovieCardProps {
    item: MediaItem;
    index: number;
}

const FALLBACK_GRADIENT = [
    'from-purple-900/60 to-obsidian-800',
    'from-cyan-900/60 to-obsidian-800',
    'from-indigo-900/60 to-obsidian-800',
    'from-pink-900/60 to-obsidian-800',
    'from-violet-900/60 to-obsidian-800',
];

const MovieCard: React.FC<MovieCardProps> = ({ item, index }) => {
    const grad = FALLBACK_GRADIENT[index % FALLBACK_GRADIENT.length];

    return (
        <article
            id={`movie-card-${item.id}`}
            className="glass-card overflow-hidden group cursor-pointer"
            style={{
                animationDelay: `${index * 60}ms`,
                animation: 'fadeUp 0.5s ease both',
            }}
        >
            {/* Poster */}
            <div className="relative overflow-hidden" style={{ aspectRatio: '2/3' }}>
                {item.poster_url ? (
                    <img
                        src={item.poster_url}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                ) : (
                    <div className={`w-full h-full bg-gradient-to-br ${grad} flex items-center justify-center`}>
                        <div className="text-center px-4 opacity-60">
                            <div className="text-5xl mb-2">{item.media_type === 'tv' ? '📺' : '🎬'}</div>
                            <p className="text-xs text-gray-400 font-medium leading-snug">{item.title}</p>
                        </div>
                    </div>
                )}

                {/* Overlay gradient */}
                <div
                    className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                    style={{ background: 'linear-gradient(to top, rgba(3,3,5,0.95) 0%, rgba(3,3,5,0.4) 60%, transparent 100%)' }}
                />

                {/* Media type badge */}
                <div className="absolute top-2.5 left-2.5">
                    <span
                        className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md"
                        style={{
                            background: item.media_type === 'tv'
                                ? 'rgba(34,211,238,0.15)'
                                : 'rgba(168,85,247,0.15)',
                            color: item.media_type === 'tv' ? '#22d3ee' : '#c084fc',
                            border: `1px solid ${item.media_type === 'tv' ? 'rgba(34,211,238,0.3)' : 'rgba(168,85,247,0.3)'}`,
                        }}
                    >
                        {item.media_type === 'tv' ? 'Series' : 'Film'}
                    </span>
                </div>

                {/* Rating ring on hover overlay */}
                <div className="absolute top-2.5 right-2.5">
                    <RatingRing rating={item.rating} size={44} />
                </div>
            </div>

            {/* Card body */}
            <div className="p-4 space-y-3">
                {/* Title + year */}
                <div>
                    <h3 className="font-semibold text-white text-sm leading-snug line-clamp-2 group-hover:text-purple-200 transition-colors">
                        {item.title}
                    </h3>
                    {item.release_year && (
                        <p className="text-xs text-gray-600 mt-0.5">{item.release_year}</p>
                    )}
                </div>

                {/* Overview — shown on hover via group */}
                {item.overview && (
                    <p className="text-xs text-gray-500 leading-relaxed line-clamp-3">
                        {item.overview}
                    </p>
                )}

                {/* Genres */}
                {item.genres.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                        {item.genres.slice(0, 3).map(g => (
                            <span key={g} className="genre-tag">{g}</span>
                        ))}
                    </div>
                )}
            </div>
        </article>
    );
};

export default MovieCard;
