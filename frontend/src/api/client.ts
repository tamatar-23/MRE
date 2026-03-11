// API layer — talks to the FastAPI backend
// In dev, Vite proxies /api → http://localhost:8000

export interface MediaItem {
    id: number;
    title: string;
    overview: string;
    genres: string[];
    release_year: string;
    rating: number;
    vote_count: number;
    poster_url: string | null;
    media_type: 'movie' | 'tv';
}

export interface RecommendResponse {
    seed: MediaItem;
    recommendations: MediaItem[];
}

const API_BASE = '/api';

export async function fetchRecommendations(
    title: string,
    limit = 15
): Promise<RecommendResponse> {
    const params = new URLSearchParams({ title, limit: String(limit) });
    const res = await fetch(`${API_BASE}/recommend?${params}`);
    if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: 'Unknown error' }));
        throw new Error(err.detail ?? `HTTP ${res.status}`);
    }
    return res.json();
}

export async function fetchSearchSuggestions(q: string): Promise<string[]> {
    if (!q.trim()) return [];
    const params = new URLSearchParams({ q });
    const res = await fetch(`${API_BASE}/search?${params}`);
    if (!res.ok) return [];
    const data = await res.json();
    return data.results ?? [];
}
