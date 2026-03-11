import React, { useState, useCallback, useEffect } from 'react';
import SearchBar from './components/SearchBar';
import RecommendationGrid from './components/RecommendationGrid';
import LoadingSkeleton from './components/LoadingSkeleton';
import type { RecommendResponse } from './api/client';
import { fetchRecommendations } from './api/client';

type AppState = 'idle' | 'loading' | 'results' | 'error';
type BackendStatus = 'checking' | 'warming' | 'ready' | 'offline';

const SUGGESTED = ['Inception', 'Stranger Things', 'The Dark Knight', 'Parasite', 'Dune'];

async function checkBackend(): Promise<{ ready: boolean; indexed: number }> {
    try {
        const r = await fetch('/health', { signal: AbortSignal.timeout(4000) });
        if (!r.ok) return { ready: false, indexed: 0 };
        const j = await r.json();
        return { ready: j.indexed_items > 0, indexed: j.indexed_items };
    } catch {
        return { ready: false, indexed: 0 };
    }
}

const App: React.FC = () => {
    const [appState, setAppState] = useState<AppState>('idle');
    const [result, setResult] = useState<RecommendResponse | null>(null);
    const [errorMsg, setErrorMsg] = useState('');
    const [lastQuery, setLastQuery] = useState('');
    const [backendStatus, setBackendStatus] = useState<BackendStatus>('checking');
    const [indexedCount, setIndexedCount] = useState(0);

    // Poll backend readiness on mount
    useEffect(() => {
        let cancelled = false;
        const poll = async () => {
            while (!cancelled) {
                const { ready, indexed } = await checkBackend();
                if (cancelled) break;
                if (ready) {
                    setBackendStatus('ready');
                    setIndexedCount(indexed);
                    break;
                } else if (indexed === 0) {
                    // Either offline or still starting
                    setBackendStatus('warming');
                }
                await new Promise(r => setTimeout(r, 3000));
            }
        };
        poll();
        return () => { cancelled = true; };
    }, []);

    const handleSearch = useCallback(async (query: string) => {
        if (backendStatus === 'warming') {
            setErrorMsg('The engine is still warming up — please wait a moment and try again.');
            setAppState('error');
            return;
        }
        setAppState('loading');
        setLastQuery(query);
        setErrorMsg('');
        try {
            const data = await fetchRecommendations(query);
            setResult(data);
            setAppState('results');
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Something went wrong';
            // Give a friendlier message for common cases
            if (msg.includes('not found') || msg.includes('404')) {
                setErrorMsg(`"${query}" wasn't found in the index. Try a slightly different spelling or another title.`);
            } else if (msg.includes('503') || msg.includes('not ready')) {
                setErrorMsg('The engine is still indexing. Please wait a few seconds and try again.');
            } else {
                setErrorMsg(msg);
            }
            setAppState('error');
        }
    }, [backendStatus]);

    return (
        <div className="relative min-h-screen overflow-x-hidden" style={{ background: '#030305' }}>
            {/* Ambient background orbs */}
            <div
                className="ambient-orb"
                style={{
                    width: 600,
                    height: 600,
                    background: '#000080',
                    top: -200,
                    left: -200,
                }}
            />
            <div
                className="ambient-orb"
                style={{
                    width: 400,
                    height: 400,
                    background: '#6D8196',
                    top: '30%',
                    right: -150,
                }}
            />
            <div
                className="ambient-orb"
                style={{
                    width: 300,
                    height: 300,
                    background: '#ADD8E6',
                    bottom: '10%',
                    left: '30%',
                }}
            />

            {/* Content */}
            <div className="relative z-10">
                {/* ─── Backend warming banner ─── */}
                {backendStatus === 'warming' && (
                    <div
                        className="fixed top-0 left-0 right-0 z-50 px-4 py-2.5 text-center text-xs font-semibold"
                        style={{
                            background: 'linear-gradient(90deg, rgba(124,58,237,0.9), rgba(168,85,247,0.9))',
                            backdropFilter: 'blur(12px)',
                        }}
                    >
                        <span className="inline-flex items-center gap-2">
                            <svg className="animate-spin w-3 h-3" viewBox="0 0 24 24" fill="none">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="white" strokeWidth="4" />
                                <path className="opacity-75" fill="white" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                            Engine is warming up — fetching &amp; indexing from TMDB. Search will be available shortly…
                        </span>
                    </div>
                )}
                {backendStatus === 'ready' && indexedCount > 0 && appState === 'idle' && (
                    <div
                        className="fixed top-0 left-0 right-0 z-50 px-4 py-2 text-center text-xs"
                        style={{ background: 'rgba(4,120,87,0.85)', backdropFilter: 'blur(12px)' }}
                    >
                        <span className="text-green-200 font-semibold">✓ Engine ready</span>
                        <span className="text-green-400 ml-1">— {indexedCount.toLocaleString()} titles indexed</span>
                    </div>
                )}

                {/* ─── Hero / Header ─── */}
                <header
                    className="flex flex-col items-center justify-center text-center px-6 pt-20 pb-12"
                    style={{ minHeight: appState === 'idle' ? '80vh' : 'auto' }}
                >
                    {/* Logo mark */}
                    <div className="mb-6 flex items-center gap-3">
                        <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center"
                            style={{
                                background: 'linear-gradient(135deg, #ADD8E6, #000080)',
                                boxShadow: '0 0 30px rgba(0,0,128,0.45)',
                            }}
                        >
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </div>
                        <span className="text-sm font-bold tracking-[0.2em] uppercase text-gray-400">
                            Media Recommendation Engine
                        </span>
                    </div>

                    {/* Headline */}
                    <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tight mb-4 leading-none">
                        <span className="gradient-text">Find What to</span>
                        <br />
                        <span className="text-white">Watch Next.</span>
                    </h1>

                    <p className="text-gray-400 text-sm sm:text-base max-w-lg mb-10 leading-relaxed">
                        Tell us a title you love and we'll analyse its genres, cast, director, and story themes
                        to surface the films and shows most likely to resonate with you — no popularity bias, no tracking.
                    </p>

                    {/* Search bar */}
                    <div className="w-full max-w-2xl">
                        <SearchBar onSearch={handleSearch} isLoading={appState === 'loading'} />
                    </div>

                    {/* Suggested pills */}
                    {appState === 'idle' && (
                        <div className="flex flex-wrap items-center justify-center gap-2 mt-6">
                            <span className="text-xs text-gray-700 mr-1">Try:</span>
                            {SUGGESTED.map(s => (
                                <button
                                    key={s}
                                    id={`suggestion-pill-${s.replace(/\s+/g, '-').toLowerCase()}`}
                                    onClick={() => handleSearch(s)}
                                    className="text-xs px-3 py-1.5 rounded-full transition-all duration-200"
                                    style={{
                                        background: 'rgba(255,255,255,0.04)',
                                        border: '1px solid rgba(255,255,255,0.08)',
                                        color: '#6b7280',
                                    }}
                                    onMouseEnter={(e: React.MouseEvent<HTMLButtonElement>) => {
                                        e.currentTarget.style.background = 'rgba(0,0,128,0.12)';
                                        e.currentTarget.style.borderColor = 'rgba(173,216,230,0.35)';
                                        e.currentTarget.style.color = '#ADD8E6';
                                    }}
                                    onMouseLeave={(e: React.MouseEvent<HTMLButtonElement>) => {
                                        e.currentTarget.style.background = 'rgba(255,255,255,0.04)';
                                        e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)';
                                        e.currentTarget.style.color = '#6b7280';
                                    }}
                                >
                                    {s}
                                </button>
                            ))}
                        </div>
                    )}
                </header>

                {/* ─── Scrolling wave divider ─── */}
                {appState !== 'idle' && (
                    <div
                        className="w-full h-px mx-auto max-w-5xl mb-10"
                        style={{ background: 'linear-gradient(90deg, transparent, rgba(168,85,247,0.3), transparent)' }}
                    />
                )}

                {/* ─── Main content area ─── */}
                <main className="max-w-7xl mx-auto px-4 sm:px-6 pb-20">
                    {/* Loading */}
                    {appState === 'loading' && (
                        <div>
                            <div className="flex items-center gap-3 mb-8">
                                <div className="w-1 h-5 rounded-full" style={{ background: 'linear-gradient(to bottom, #ADD8E6, #000080)' }} />
                                <p className="text-xs font-semibold uppercase tracking-widest text-gray-500">
                                    Analysing matches for <span style={{ color: '#ADD8E6' }}>"{lastQuery}"</span>…
                                </p>
                            </div>
                            <LoadingSkeleton />
                        </div>
                    )}

                    {/* Results */}
                    {appState === 'results' && result && (
                        <RecommendationGrid
                            items={result.recommendations}
                            seed={result.seed}
                        />
                    )}

                    {/* Error */}
                    {appState === 'error' && (
                        <div
                            className="max-w-md mx-auto text-center p-8 rounded-2xl"
                            style={{
                                background: errorMsg.includes('warming') || errorMsg.includes('indexing')
                                    ? 'rgba(0,0,128,0.06)'
                                    : 'rgba(239,68,68,0.05)',
                                border: errorMsg.includes('warming') || errorMsg.includes('indexing')
                                    ? '1px solid rgba(173,216,230,0.2)'
                                    : '1px solid rgba(239,68,68,0.2)',
                            }}
                        >
                            <div className="text-4xl mb-4">
                                {errorMsg.includes('warming') || errorMsg.includes('indexing') ? '⏳' : '🔍'}
                            </div>
                            <h3 className="text-white font-semibold mb-2">
                                {errorMsg.includes('warming') || errorMsg.includes('indexing')
                                    ? 'Index Building…'
                                    : 'No Results Found'}
                            </h3>
                            <p className="text-gray-500 text-sm mb-5">{errorMsg}</p>
                            <button
                                onClick={() => setAppState('idle')}
                                className="text-sm px-5 py-2.5 rounded-xl font-medium"
                                style={{
                                    background: 'linear-gradient(135deg, #ADD8E6, #000080)',
                                    color: '#fff',
                                }}
                            >
                                {errorMsg.includes('warming') || errorMsg.includes('indexing')
                                    ? 'OK, I\'ll Wait'
                                    : 'Try Again'}
                            </button>
                        </div>
                    )}
                </main>

                {/* ─── Footer ─── */}
                <footer className="text-center py-8 border-t border-white/[0.03]">
                    <p className="text-xs text-gray-800">
                        MEDIA RECOMMENDATION ENGINE · TF-IDF + Cosine Similarity · Powered by TMDB
                    </p>
                </footer>
            </div>
        </div>
    );
};

export default App;
