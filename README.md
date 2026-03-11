# Media Recommendation Engine

A blazing-fast, content-based media recommendation platform that helps you discover movies and TV shows based on your favorite titles.

![MRE Frontend Preview](frontend/public/favicon.ico) <!-- Placeholder -->

## Overview

The **Media Recommendation Engine** (formerly Obsidian Engine) leverages a custom-built, in-memory TF-IDF vectorization and cosine similarity engine using `scikit-learn` and `pandas` to provide instant, highly relevant recommendations. 

It seamlessly integrates with the [TMDB API](https://developer.themoviedb.org/docs) to fetch a seed corpus upon startup and dynamically retrieves and indexes new titles on the fly. 

## Features

- **Blazing Fast Autocomplete:** Search for your favorite movies and TV shows instantly.
- **Content-Based Recommendations:** Get personalized suggestions based on genres, cast, directors, keywords, and plot overviews.
- **Dynamic Corpus Expansion:** Titles not found in the local index are fetched live from TMDB, scored, and cached instantly without slowing down the application.
- **Hyper-Aesthetic UI:** A visually stunning frontend built with React, Tailwind CSS, and Framer Motion (or standard modern CSS) following brutalist and minimalistic design principles.
- **Start-up Automation:** A single PowerShell script to boot up both the frontend and backend servers.

## Tech Stack

### Backend
- **Framework:** FastAPI / Python
- **Machine Learning:** Scikit-Learn (TF-IDF Vectorizer), Pandas, NumPy, SciPy
- **Networking:** HTTPX (Asynchronous HTTP Client)

### Frontend
- **Framework:** React 18, TypeScript, Vite
- **Styling:** Tailwind CSS, PostCSS, Autoprefixer

## Getting Started

### Prerequisites

Ensure you have the following installed on your machine:
- **Python 3.9+**
- **Node.js (v18+)**
- **npm** or **yarn**
- A TMDB API Key (Get one from [TMDB](https://www.themoviedb.org/settings/api))

### Setup & Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/your-username/media-recommendation-engine.git
   cd media-recommendation-engine
   ```

2. **Backend Setup:**
   Navigate into the `backend` directory, install the dependencies, and configure your `.env`:
   ```bash
   cd backend
   pip install -r requirements.txt
   ```
   Create a `.env` file in the `backend` directory and add your API key:
   ```env
   TMDB_API_KEY=your_tmdb_api_key_here
   ```

3. **Frontend Setup:**
   Navigate into the `frontend` directory and install the required NPM packages:
   ```bash
   cd ../frontend
   npm install
   ```

### Running the Application (Windows)

The simplest way to start the Media Recommendation Engine on Windows is to use the provided `start.ps1` script from the project root. This will launch both the FastAPI backend and the Vite frontend simultaneously.

```powershell
.\start.ps1
```

- **Backend** will be available at: http://localhost:8000
- **Frontend** will be available at: http://localhost:5173

*If you prefer to start them manually, follow the backend and frontend package scripts respectively.*

## Project Structure

```
MRE/
├── backend/                  # Python FastAPI application
│   ├── main.py               # Application entry point, TF-IDF Model & Endpoints
│   ├── requirements.txt      # Python dependencies
│   └── .env                  # Environment variables (TMDB API Key)
├── frontend/                 # React frontend application
│   ├── src/                  # React components and Application logic
│   ├── public/               # Static assets
│   ├── package.json          # Node.js dependencies
│   ├── tailwind.config.js    # Tailwind configuration
│   └── vite.config.ts        # Vite configuration
├── start.ps1                 # Bootup script for both servers
└── README.md                 # Project documentation
```

## Contributing

Contributions, issues, and feature requests are welcome! Feel free to check the [issues page](https://github.com/your-username/media-recommendation-engine/issues).

## License

This project is open-source and available under the [MIT License](LICENSE).
