"""
Media Recommendation Engine — FastAPI Backend  (Option B)
==========================================================
Startup  : Fetches ~200 popular/top-rated titles in ~20-40 s to build
           a seed TF-IDF corpus.
Runtime  : Any title not in local index is fetched live from TMDB,
           scored against the corpus with the saved vectoriser (no
           matrix refit), then cached so the next hit is instant.
"""

from __future__ import annotations

import asyncio
import os
import re
import logging
from contextlib import asynccontextmanager
from typing import Any

import httpx
import numpy as np
import pandas as pd
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from scipy.sparse import vstack  # for appending rows to sparse matrix

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
load_dotenv()

TMDB_API_KEY  = os.getenv("TMDB_API_KEY", "")
TMDB_BASE     = "https://api.themoviedb.org/3"
TMDB_IMG      = "https://image.tmdb.org/t/p/w500"

logging.basicConfig(level=logging.INFO, format="%(levelname)s │ %(message)s")
log = logging.getLogger("mre")

# ---------------------------------------------------------------------------
# In-memory model state
# ---------------------------------------------------------------------------
class ModelState:
    df:          pd.DataFrame       = None
    tfidf:       TfidfVectorizer    = None
    tfidf_matrix                   = None   # scipy sparse (N, F)
    cosine_sim:  np.ndarray         = None
    indices:     pd.Series          = None   # title.lower() → row index
    # set of TMDB IDs already cached (avoids duplicate insertions)
    cached_ids:  set[int]           = None

state = ModelState()

# ---------------------------------------------------------------------------
# TMDB helpers
# ---------------------------------------------------------------------------

async def _get(client: httpx.AsyncClient, url: str, params: dict, timeout: int = 15) -> dict | None:
    try:
        params["api_key"] = TMDB_API_KEY
        params.setdefault("language", "en-US")
        r = await client.get(url, params=params, timeout=timeout)
        r.raise_for_status()
        return r.json()
    except Exception as exc:
        log.debug("TMDB request failed: %s", exc)
        return None


async def fetch_list_page(client: httpx.AsyncClient, endpoint: str, page: int) -> list[int]:
    """Return TMDB IDs from one page of a list endpoint."""
    data = await _get(client, f"{TMDB_BASE}{endpoint}", {"page": page})
    if not data:
        return []
    return [r["id"] for r in data.get("results", [])]


async def fetch_movie_details(client: httpx.AsyncClient, movie_id: int) -> dict | None:
    return await _get(
        client,
        f"{TMDB_BASE}/movie/{movie_id}",
        {"append_to_response": "credits,keywords"},
    )


async def fetch_tv_details(client: httpx.AsyncClient, tv_id: int) -> dict | None:
    return await _get(
        client,
        f"{TMDB_BASE}/tv/{tv_id}",
        {"append_to_response": "credits,keywords"},
    )


async def tmdb_search_movie(client: httpx.AsyncClient, query: str) -> list[dict]:
    data = await _get(client, f"{TMDB_BASE}/search/movie", {"query": query, "include_adult": "false"})
    return (data or {}).get("results", [])


async def tmdb_search_tv(client: httpx.AsyncClient, query: str) -> list[dict]:
    data = await _get(client, f"{TMDB_BASE}/search/tv", {"query": query, "include_adult": "false"})
    return (data or {}).get("results", [])


async def discover_by_genre(client: httpx.AsyncClient, genre_ids: str, media: str, pages: int = 2) -> list[int]:
    """
    Discover movies or TV shows matching given genre IDs.
    Returns a flat list of TMDB IDs.
    """
    endpoint = f"/discover/{media}"
    ids: list[int] = []
    for p in range(1, pages + 1):
        data = await _get(client, f"{TMDB_BASE}{endpoint}", {
            "with_genres": genre_ids,
            "sort_by": "vote_count.desc",
            "page": p,
        })
        if data:
            ids.extend(r["id"] for r in data.get("results", []))
    return ids

# ---------------------------------------------------------------------------
# Parsing
# ---------------------------------------------------------------------------

def clean_token(text: str) -> str:
    return re.sub(r"\s+", "", text).lower()


def build_soup(row: pd.Series) -> str:
    parts: list[str] = []
    for g in row.get("genres", []):
        t = clean_token(g);  parts += [t, t, t]
    for a in row.get("cast", [])[:3]:
        t = clean_token(a);  parts += [t, t]
    for d in row.get("directors", []):
        t = clean_token(d);  parts += [t, t, t]
    for k in row.get("keywords", [])[:15]:
        t = clean_token(k);  parts += [t, t]
    parts.append(str(row.get("overview", "")).lower())
    return " ".join(parts)


def parse_movie(data: dict) -> dict:
    genres    = [g["name"] for g in data.get("genres", [])]
    cast      = [c["name"] for c in data.get("credits", {}).get("cast", [])[:10]]
    directors = [c["name"] for c in data.get("credits", {}).get("crew", []) if c.get("job") == "Director"]
    keywords  = [k["name"] for k in data.get("keywords", {}).get("keywords", [])]
    return dict(
        id=data["id"], media_type="movie",
        title=data.get("title") or data.get("name", "Unknown"),
        overview=data.get("overview", ""),
        genres=genres, cast=cast, directors=directors, keywords=keywords,
        release_year=(data.get("release_date") or "")[:4],
        rating=round(data.get("vote_average", 0.0), 1),
        vote_count=data.get("vote_count", 0),
        poster_path=data.get("poster_path"),
        genre_ids=[g["id"] for g in data.get("genres", [])],
    )


def parse_tv(data: dict) -> dict:
    genres    = [g["name"] for g in data.get("genres", [])]
    cast      = [c["name"] for c in data.get("credits", {}).get("cast", [])[:10]]
    creators  = [c["name"] for c in data.get("created_by", [])]
    directors = creators or [c["name"] for c in data.get("credits", {}).get("crew", [])
                             if c.get("job") in ("Director", "Executive Producer")]
    keywords  = [k["name"] for k in data.get("keywords", {}).get("results", [])]
    return dict(
        id=data["id"], media_type="tv",
        title=data.get("name") or data.get("title", "Unknown"),
        overview=data.get("overview", ""),
        genres=genres, cast=cast, directors=directors, keywords=keywords,
        release_year=(data.get("first_air_date") or "")[:4],
        rating=round(data.get("vote_average", 0.0), 1),
        vote_count=data.get("vote_count", 0),
        poster_path=data.get("poster_path"),
        genre_ids=[g["id"] for g in data.get("genres", [])],
    )

# ---------------------------------------------------------------------------
# Seed ingestion  (Option B — small & fast)
# ---------------------------------------------------------------------------

# Only 3 pages per endpoint × 4 endpoints = 240 IDs max → ~150 usable after filtering
SEED_ENDPOINTS = [
    ("/movie/popular",  3),
    ("/movie/top_rated", 3),
    ("/tv/popular",     3),
    ("/tv/top_rated",   3),
]


async def fetch_seed_corpus() -> list[dict]:
    """
    Fetch a small but high-quality seed corpus at startup.
    Total wall-clock: ~20-40 seconds with TMDB_API_KEY set.
    """
    if not TMDB_API_KEY or TMDB_API_KEY == "your_tmdb_api_key_here":
        log.warning("No valid TMDB_API_KEY — using demo fallback data")
        return _demo_data()

    records: list[dict] = []
    sem = asyncio.Semaphore(20)

    async with httpx.AsyncClient() as client:
        movie_ids: set[int] = set()
        tv_ids:    set[int] = set()

        for endpoint, pages in SEED_ENDPOINTS:
            is_tv = endpoint.startswith("/tv/")
            for p in range(1, pages + 1):
                ids = await fetch_list_page(client, endpoint, p)
                (tv_ids if is_tv else movie_ids).update(ids)

        log.info("Seed: %d movie IDs, %d TV IDs — fetching details …",
                 len(movie_ids), len(tv_ids))

        async def g_movie(mid):
            async with sem:
                return await fetch_movie_details(client, mid)

        async def g_tv(tid):
            async with sem:
                return await fetch_tv_details(client, tid)

        movie_details = await asyncio.gather(*[g_movie(m) for m in movie_ids])
        tv_details    = await asyncio.gather(*[g_tv(t)   for t in tv_ids])

        for d in movie_details:
            if d and d.get("vote_count", 0) >= 10:
                records.append(parse_movie(d))
        for d in tv_details:
            if d and d.get("vote_count", 0) >= 10:
                records.append(parse_tv(d))

    log.info("Seed corpus: %d items", len(records))
    return records


def _demo_data() -> list[dict]:
    kw: list[str] = []
    gi: list[int] = []
    return [
        dict(id=1,  media_type="movie", title="Inception",               overview="A thief who enters dreams.",                                              genres=["Action","Sci-Fi","Thriller"],    cast=["Leonardo DiCaprio","Joseph Gordon-Levitt"], directors=["Christopher Nolan"],   keywords=["dream","heist"],       release_year="2010", rating=8.8, vote_count=34000, poster_path=None, genre_ids=[28,878,53]),
        dict(id=2,  media_type="movie", title="Interstellar",             overview="Astronauts travel through a wormhole near Saturn.",                       genres=["Adventure","Drama","Sci-Fi"],    cast=["Matthew McConaughey","Anne Hathaway"],      directors=["Christopher Nolan"],   keywords=["space","time"],        release_year="2014", rating=8.6, vote_count=32000, poster_path=None, genre_ids=[12,18,878]),
        dict(id=3,  media_type="movie", title="The Dark Knight",          overview="Batman battles the Joker.",                                              genres=["Action","Crime","Drama"],         cast=["Christian Bale","Heath Ledger"],            directors=["Christopher Nolan"],   keywords=["batman","joker"],      release_year="2008", rating=9.0, vote_count=29000, poster_path=None, genre_ids=[28,80,18]),
        dict(id=4,  media_type="movie", title="The Matrix",               overview="A hacker discovers reality is a simulation.",                            genres=["Action","Sci-Fi"],               cast=["Keanu Reeves","Laurence Fishburne"],         directors=["Lana Wachowski"],      keywords=["simulation","hacker"], release_year="1999", rating=8.7, vote_count=25000, poster_path=None, genre_ids=[28,878]),
        dict(id=5,  media_type="movie", title="Parasite",                 overview="A poor family schemes to become employed by a wealthy family.",          genres=["Comedy","Drama","Thriller"],     cast=["Song Kang-ho","Lee Sun-kyun"],              directors=["Bong Joon-ho"],        keywords=["class","family"],      release_year="2019", rating=8.5, vote_count=18000, poster_path=None, genre_ids=[35,18,53]),
        dict(id=6,  media_type="tv",    title="Stranger Things",          overview="Kids uncover government experiments and supernatural forces.",           genres=["Drama","Fantasy","Horror"],      cast=["Millie Bobby Brown","Finn Wolfhard"],        directors=["The Duffer Brothers"], keywords=["supernatural"],        release_year="2016", rating=8.7, vote_count=15000, poster_path=None, genre_ids=[18,10765,27]),
        dict(id=7,  media_type="tv",    title="Breaking Bad",             overview="A chemistry teacher turns to manufacturing methamphetamine.",            genres=["Crime","Drama","Thriller"],      cast=["Bryan Cranston","Aaron Paul"],              directors=["Vince Gilligan"],      keywords=["drugs","crime"],       release_year="2008", rating=9.5, vote_count=20000, poster_path=None, genre_ids=[80,18,53]),
        dict(id=8,  media_type="movie", title="Dune",                     overview="A noble family's son leads desert warriors against a galactic emperor.", genres=["Action","Adventure","Sci-Fi"],   cast=["Timothée Chalamet","Rebecca Ferguson"],     directors=["Denis Villeneuve"],    keywords=["desert","empire"],     release_year="2021", rating=8.0, vote_count=16000, poster_path=None, genre_ids=[28,12,878]),
        dict(id=9,  media_type="movie", title="Arrival",                  overview="A linguist communicates with alien lifeforms.",                         genres=["Drama","Mystery","Sci-Fi"],      cast=["Amy Adams","Jeremy Renner"],                directors=["Denis Villeneuve"],    keywords=["alien","language"],    release_year="2016", rating=7.9, vote_count=14000, poster_path=None, genre_ids=[18,9648,878]),
        dict(id=10, media_type="movie", title="The Shawshank Redemption", overview="Two imprisoned men find solace and redemption.",                        genres=["Drama"],                         cast=["Tim Robbins","Morgan Freeman"],             directors=["Frank Darabont"],      keywords=["prison","redemption"], release_year="1994", rating=9.3, vote_count=26000, poster_path=None, genre_ids=[18]),
    ]


async def build_model() -> None:
    """Build the seed TF-IDF model at startup."""
    records = await fetch_seed_corpus()

    df = pd.DataFrame(records)
    df.drop_duplicates(subset=["id"], inplace=True)
    df.reset_index(drop=True, inplace=True)
    df["soup"] = df.apply(build_soup, axis=1)

    log.info("Fitting TF-IDF on %d seed items …", len(df))
    tfidf = TfidfVectorizer(stop_words="english", ngram_range=(1, 2), min_df=1, max_features=50_000)
    tfidf_matrix = tfidf.fit_transform(df["soup"])

    log.info("Computing cosine similarity matrix …")
    cosine_sim = cosine_similarity(tfidf_matrix, tfidf_matrix)

    state.df          = df
    state.tfidf       = tfidf
    state.tfidf_matrix = tfidf_matrix
    state.cosine_sim  = cosine_sim
    state.indices     = pd.Series(df.index, index=df["title"].str.lower())
    state.cached_ids  = set(df["id"].tolist())

    log.info("✓ Model ready — %d seed titles indexed", len(df))

# ---------------------------------------------------------------------------
# Live lookup + caching
# ---------------------------------------------------------------------------

async def live_fetch_record(query: str) -> dict | None:
    """Search TMDB for `query`, return a parsed record or None."""
    if not TMDB_API_KEY or TMDB_API_KEY == "your_tmdb_api_key_here":
        return None
    async with httpx.AsyncClient() as client:
        results = await tmdb_search_movie(client, query)
        if results:
            d = await fetch_movie_details(client, results[0]["id"])
            if d:
                return parse_movie(d)
        results = await tmdb_search_tv(client, query)
        if results:
            d = await fetch_tv_details(client, results[0]["id"])
            if d:
                return parse_tv(d)
    return None


async def expand_corpus_for(record: dict) -> None:
    """
    Discover 40 more titles that share the same genres as `record` and
    inject any new ones into the in-memory corpus.  This quietly enriches
    the index in the background over time.
    """
    if not TMDB_API_KEY:
        return
    genre_ids_str = ",".join(str(g) for g in record.get("genre_ids", []))
    if not genre_ids_str:
        return

    media = record["media_type"]  # "movie" or "tv"
    async with httpx.AsyncClient() as client:
        sem = asyncio.Semaphore(10)
        ids = await discover_by_genre(client, genre_ids_str, media, pages=2)

        new_ids = [i for i in ids if i not in state.cached_ids][:40]
        if not new_ids:
            return

        fetch_fn = fetch_movie_details if media == "movie" else fetch_tv_details
        parse_fn = parse_movie         if media == "movie" else parse_tv

        async def g(tid):
            async with sem:
                return await fetch_fn(client, tid)

        details = await asyncio.gather(*[g(i) for i in new_ids])
        new_records = [parse_fn(d) for d in details if d and d.get("vote_count", 0) >= 10]

    if new_records:
        _bulk_inject(new_records)
        log.info("Corpus expanded: +%d titles (total %d)", len(new_records), len(state.df))


def _bulk_inject(records: list[dict]) -> None:
    """Add multiple new records to the in-memory state."""
    new_df = pd.DataFrame(records)
    new_df = new_df[~new_df["id"].isin(state.cached_ids)]
    if new_df.empty:
        return

    new_df["soup"] = new_df.apply(build_soup, axis=1)
    state.df = pd.concat([state.df, new_df], ignore_index=True)
    state.cached_ids.update(new_df["id"].tolist())

    # Extend the sparse TF-IDF matrix WITHOUT refitting
    new_vecs = state.tfidf.transform(new_df["soup"])
    state.tfidf_matrix = vstack([state.tfidf_matrix, new_vecs])

    # Recompute full cosine matrix (still fast: seed + expansions, not 3k rows)
    state.cosine_sim = cosine_similarity(state.tfidf_matrix, state.tfidf_matrix)
    state.indices = pd.Series(state.df.index, index=state.df["title"].str.lower())


def _single_inject(record: dict) -> int:
    """
    Add one live-fetched record to state.
    Returns the new row index.
    """
    _bulk_inject([record])
    return state.indices.get(record["title"].lower(), len(state.df) - 1)


def compute_live_sim(record: dict, limit: int) -> tuple[dict, list[dict]]:
    """
    Score a freshly-fetched title against the current corpus without
    touching state (read-only).  Returns (seed_card, [rec_cards]).
    """
    soup    = build_soup(pd.Series(record))
    vec     = state.tfidf.transform([soup])
    sims    = cosine_similarity(vec, state.tfidf_matrix)[0]
    top_idx = np.argsort(sims)[::-1][:limit]

    seed = {
        "id":           record["id"],
        "title":        record["title"],
        "overview":     record["overview"],
        "genres":       record["genres"],
        "release_year": record["release_year"],
        "rating":       float(record["rating"]),
        "vote_count":   int(record["vote_count"]),
        "poster_url":   f"{TMDB_IMG}{record['poster_path']}" if record.get("poster_path") else None,
        "media_type":   record["media_type"],
    }
    recs = [_format_card(state.df.iloc[i]) for i in top_idx]
    return seed, recs

# ---------------------------------------------------------------------------
# FastAPI
# ---------------------------------------------------------------------------

@asynccontextmanager
async def lifespan(app: FastAPI):
    await build_model()
    yield

app = FastAPI(
    title="Media Recommendation Engine",
    description="Content-based media recommendation API (Option B — seed + live)",
    version="3.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def fuzzy_find(query: str) -> str | None:
    """
    Strict local-index lookup. Returns a title key only when the match is
    unambiguous. Anything uncertain returns None so the live TMDB path runs.

    Tiers (checked in order, first hit wins):
      1. Exact      — query == title  (e.g. "cars" == "cars")
      2. Prefix     — title starts with the full query text
                      shortest matching title wins
                      (e.g. "cars" → "cars 2" < "cars 3")
      3. Whole-word — query appears as a complete word/phrase inside the
                      title AND covers ≥ 60 % of the title's length
                      (prevents "cars" hitting "johnny carson")
      4. None       — let live TMDB handle it
    """
    import re as _re
    q = query.lower().strip()
    if not q:
        return None

    # ── Tier 1: exact ─────────────────────────────────────────────────────
    if q in state.indices.index:
        return q

    # ── Tier 2: prefix (title starts with query text) ─────────────────────
    prefix_hits = [(t, len(t)) for t in state.indices.index if t.startswith(q)]
    if prefix_hits:
        return min(prefix_hits, key=lambda x: x[1])[0]   # shortest = closest

    # ── Tier 3: whole-word match with coverage guard ───────────────────────
    pattern = r"\b" + _re.escape(q) + r"\b"
    ww_hits = []
    for title in state.indices.index:
        if _re.search(pattern, title):
            coverage = len(q) / max(len(title), 1)
            if coverage >= 0.60:           # query must be ≥60% of the title
                ww_hits.append((title, coverage))
    if ww_hits:
        return max(ww_hits, key=lambda x: x[1])[0]        # highest coverage

    # ── Tier 4: no confident match → live TMDB ────────────────────────────
    return None


def _format_card(row: pd.Series) -> dict[str, Any]:
    return {
        "id":           int(row["id"]),
        "title":        row["title"],
        "overview":     row["overview"],
        "genres":       row["genres"],
        "release_year": row["release_year"],
        "rating":       float(row["rating"]),
        "vote_count":   int(row["vote_count"]),
        "poster_url":   f"{TMDB_IMG}{row['poster_path']}" if row.get("poster_path") else None,
        "media_type":   row["media_type"],
    }

# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@app.get("/health")
async def health():
    return {
        "status": "ok",
        "indexed_items": len(state.df) if state.df is not None else 0,
    }


@app.get("/api/search")
async def search(q: str = Query(..., min_length=1)):
    """
    Autocomplete suggestions.
    Returns up to 15 results: local index matches first, then live TMDB.
    """
    if state.df is None:
        raise HTTPException(503, "Model not ready yet")

    q_lower = q.lower().strip()
    mask    = state.df["title"].str.lower().str.contains(re.escape(q_lower), na=False)
    local   = state.df["title"][mask].head(10).tolist()

    live: list[str] = []
    if TMDB_API_KEY and TMDB_API_KEY != "your_tmdb_api_key_here":
        try:
            async with httpx.AsyncClient() as client:
                data = await _get(client, f"{TMDB_BASE}/search/multi", {
                    "query": q, "include_adult": "false",
                })
                if data:
                    for item in data.get("results", [])[:20]:
                        # Skip people (actors, directors, etc.)
                        if item.get("media_type") == "person":
                            continue
                        name = item.get("title") or item.get("name", "")
                        if name and name not in local and name not in live:
                            live.append(name)
        except Exception:
            pass

    combined = local[:]
    for lr in live:
        if lr not in combined:
            combined.append(lr)
        if len(combined) >= 15:
            break

    return {"results": combined}


@app.get("/api/recommend")
async def recommend(
    title: str = Query(..., min_length=1),
    limit: int = Query(15, ge=1, le=50),
):
    """
    Content-based recommendations.
    1. Check local index (fast cosine-sim lookup).
    2. If missing → fetch from TMDB live, score against corpus, cache it,
       and fire-and-forget a background genre-expansion task.
    """
    if state.df is None or state.cosine_sim is None:
        raise HTTPException(503, "Model not ready yet")

    matched_key = fuzzy_find(title)

    # ── Live fallback ─────────────────────────────────────────────────────
    if matched_key is None:
        log.info("'%s' not in index — fetching from TMDB live …", title)
        record = await live_fetch_record(title)
        if record is None:
            raise HTTPException(404, detail=f"'{title}' was not found in the index or on TMDB.")

        # Score against current corpus (no refit)
        seed, recs = compute_live_sim(record, limit)

        # Cache the new title into the index for next time
        _single_inject(record)

        # Fire-and-forget: enrich corpus with genre-similar titles
        asyncio.create_task(expand_corpus_for(record))

        return {"seed": seed, "recommendations": recs, "live_fetched": True}

    # ── Local index hit ───────────────────────────────────────────────────
    idx = state.indices[matched_key]
    if isinstance(idx, pd.Series):
        idx = idx.iloc[0]

    sim_scores = list(enumerate(state.cosine_sim[idx]))
    sim_scores.sort(key=lambda x: x[1], reverse=True)
    sim_scores = [s for s in sim_scores if s[0] != idx][:limit]

    results = [_format_card(state.df.iloc[i]) for i, _ in sim_scores]
    seed    = _format_card(state.df.iloc[idx])

    return {"seed": seed, "recommendations": results, "live_fetched": False}
