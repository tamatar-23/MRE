import React, { useState, useEffect, useRef, useCallback } from 'react';
import { fetchSearchSuggestions } from '../api/client';

interface SearchBarProps {
    onSearch: (query: string) => void;
    isLoading: boolean;
}

const SearchBar: React.FC<SearchBarProps> = ({ onSearch, isLoading }) => {
    const [value, setValue] = useState('');
    const [suggestions, setSuggestions] = useState<string[]>([]);
    const [showDropdown, setShowDropdown] = useState(false);
    const [activeSuggestion, setActiveSuggestion] = useState(-1);
    const inputRef = useRef<HTMLInputElement>(null);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    // Prevents the debounce from re-fetching right after the user picks a
    // suggestion and the input value changes programmatically.
    const suppressNextFetch = useRef(false);

    const getSuggestions = useCallback(async (q: string) => {
        if (q.length < 2) { setSuggestions([]); setShowDropdown(false); return; }
        if (suppressNextFetch.current) { suppressNextFetch.current = false; return; }
        const results = await fetchSearchSuggestions(q);
        setSuggestions(results);
        setShowDropdown(results.length > 0);
    }, []);

    useEffect(() => {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => getSuggestions(value), 280);
        return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
    }, [value, getSuggestions]);

    const closeDropdown = () => {
        setShowDropdown(false);
        setSuggestions([]);
        setActiveSuggestion(-1);
        // Cancel any pending debounced fetch
        if (debounceRef.current) clearTimeout(debounceRef.current);
        suppressNextFetch.current = true;
    };

    const handleSubmit = (q = value) => {
        if (!q.trim()) return;
        closeDropdown();
        onSearch(q.trim());
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'ArrowDown') {
            setActiveSuggestion(p => Math.min(p + 1, suggestions.length - 1));
        } else if (e.key === 'ArrowUp') {
            setActiveSuggestion(p => Math.max(p - 1, -1));
        } else if (e.key === 'Enter') {
            if (activeSuggestion >= 0) {
                const sel = suggestions[activeSuggestion];
                setValue(sel);
                handleSubmit(sel);
            } else {
                handleSubmit();
            }
        } else if (e.key === 'Escape') {
            closeDropdown();
        }
    };

    return (
        <div className="w-full max-w-2xl mx-auto relative">
            <div
                className="relative rounded-2xl transition-all duration-300"
                style={{
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid rgba(255,255,255,0.07)',
                }}
            >
                {/* Search icon */}
                <div className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="11" cy="11" r="8" />
                        <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                </div>

                <input
                    ref={inputRef}
                    id="search-input"
                    type="text"
                    value={value}
                    onChange={e => { setValue(e.target.value); setActiveSuggestion(-1); suppressNextFetch.current = false; }}
                    onKeyDown={handleKeyDown}
                    onFocus={() => {
                        // Only re-open if we have suggestions AND didn't just submit
                        if (!suppressNextFetch.current && suggestions.length > 0) {
                            setShowDropdown(true);
                        }
                    }}
                    onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
                    placeholder="Search movies, shows, directors…"
                    className="w-full bg-transparent text-white placeholder-gray-600 text-base font-medium py-4 pl-12 pr-36 outline-none rounded-2xl"
                    autoComplete="off"
                    spellCheck={false}
                />

                {/* CTA button */}
                <button
                    onClick={() => handleSubmit()}
                    disabled={isLoading || !value.trim()}
                    id="search-submit-btn"
                    className="absolute right-3 top-1/2 -translate-y-1/2 px-5 py-2 rounded-xl text-sm font-semibold transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
                    style={{
                        background: 'linear-gradient(135deg, #ADD8E6, #000080)',
                        color: '#fff',
                        boxShadow: '0 4px 20px rgba(0,0,128,0.4)',
                    }}
                >
                    {isLoading ? (
                        <span className="flex items-center gap-2">
                            <svg className="animate-spin w-3.5 h-3.5" viewBox="0 0 24 24" fill="none">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                            Searching
                        </span>
                    ) : 'Search'}
                </button>
            </div>

            {/* Autocomplete dropdown */}
            {showDropdown && suggestions.length > 0 && (
                <div
                    className="absolute left-0 right-0 mt-2 rounded-xl overflow-hidden z-50"
                    style={{
                        background: 'rgba(6,9,15,0.98)',
                        border: '1px solid rgba(0,0,128,0.3)',
                        backdropFilter: 'blur(20px)',
                        boxShadow: '0 20px 60px rgba(0,0,0,0.6), 0 0 0 1px rgba(173,216,230,0.08)',
                    }}
                >
                    {suggestions.map((s, i) => (
                        <button
                            key={s}
                            id={`suggestion-${i}`}
                            // onMouseDown prevents the input's onBlur from firing before onClick
                            onMouseDown={e => e.preventDefault()}
                            onClick={() => { setValue(s); handleSubmit(s); }}
                            className="w-full text-left px-5 py-3 text-sm transition-colors duration-150 flex items-center gap-3"
                            style={{
                                background: i === activeSuggestion ? 'rgba(0,0,128,0.14)' : 'transparent',
                                color: i === activeSuggestion ? '#ADD8E6' : '#9ca3af',
                                borderBottom: i < suggestions.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
                            }}
                        >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="opacity-40">
                                <polyline points="9 18 15 12 9 6" />
                            </svg>
                            {s}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

export default SearchBar;
